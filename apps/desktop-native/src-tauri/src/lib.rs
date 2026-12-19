use std::io::Read;
use std::sync::mpsc;
use std::thread;

use rust_embed::RustEmbed;
use tauri::{WebviewUrl, WebviewWindowBuilder};
use tiny_http::{Header, Method, Request, Response, Server, StatusCode};

const ACCOUNT_ORIGIN: &str = "https://openbot.run";
const MAX_PROXY_BODY_BYTES: usize = 32 * 1024 * 1024;

#[derive(RustEmbed)]
#[folder = "../../../apps/web/dist"]
struct WebAssets;

fn mime_type(path: &str) -> &'static str {
    match path.rsplit('.').next().unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" | "webmanifest" => "application/json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "ico" => "image/x-icon",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        "wasm" => "application/wasm",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "vtt" => "text/vtt; charset=utf-8",
        "map" => "application/json",
        _ => "application/octet-stream",
    }
}

fn header(name: &str, value: &str) -> Header {
    Header::from_bytes(name.as_bytes(), value.as_bytes()).expect("valid response header")
}

fn send_bytes(request: Request, status: u16, content_type: &str, body: Vec<u8>) {
    let response = Response::from_data(body)
        .with_status_code(StatusCode(status))
        .with_header(header("Content-Type", content_type))
        .with_header(header("X-Content-Type-Options", "nosniff"))
        .with_header(header("Referrer-Policy", "no-referrer"));
    let _ = request.respond(response);
}

fn serve_asset(request: Request) {
    let raw_path = request.url().split('?').next().unwrap_or("/").to_string();
    if request.method() != &Method::Get && request.method() != &Method::Head {
        send_bytes(request, 405, "text/plain; charset=utf-8", b"Method not allowed".to_vec());
        return;
    }
    let asset_path = match raw_path.as_str() {
        "/" | "/app" | "/app/" => "app.html",
        other => other.trim_start_matches('/'),
    };
    if asset_path.contains("..") {
        send_bytes(request, 400, "text/plain; charset=utf-8", b"Bad request".to_vec());
        return;
    }
    let is_navigation = !asset_path.contains('.');
    let asset = WebAssets::get(asset_path).or_else(|| if is_navigation { WebAssets::get("app.html") } else { None });
    let Some(asset) = asset else {
        send_bytes(request, 404, "text/plain; charset=utf-8", b"Not found".to_vec());
        return;
    };
    let served_path = if WebAssets::get(asset_path).is_some() { asset_path } else { "app.html" };
    let content_type = mime_type(served_path);
    let cache = if served_path.starts_with("app-assets/") {
        "public, max-age=31536000, immutable"
    } else {
        "no-store"
    };
    let body = asset.data.into_owned();
    let response = Response::from_data(body)
        .with_status_code(StatusCode(200))
        .with_header(header("Content-Type", content_type))
        .with_header(header("Cache-Control", cache))
        .with_header(header("X-Content-Type-Options", "nosniff"))
        .with_header(header("Referrer-Policy", "no-referrer"));
    let _ = request.respond(response);
}

fn proxy_account_request(mut request: Request, client: &reqwest::blocking::Client) {
    let path = request.url().to_string();
    if !path.starts_with("/api/browser/") {
        send_bytes(request, 404, "application/json", br#"{"error":{"code":"not_found","message":"Not found."}}"#.to_vec());
        return;
    }
    let method = match request.method().as_str() {
        "GET" => reqwest::Method::GET,
        "POST" => reqwest::Method::POST,
        "PUT" => reqwest::Method::PUT,
        "PATCH" => reqwest::Method::PATCH,
        "DELETE" => reqwest::Method::DELETE,
        "OPTIONS" => {
            send_bytes(request, 204, "text/plain; charset=utf-8", Vec::new());
            return;
        }
        _ => {
            send_bytes(request, 405, "application/json", br#"{"error":{"code":"method_not_allowed","message":"Method not allowed."}}"#.to_vec());
            return;
        }
    };
    let mut body = Vec::new();
    let read = request
        .as_reader()
        .take((MAX_PROXY_BODY_BYTES + 1) as u64)
        .read_to_end(&mut body);
    if read.is_err() || body.len() > MAX_PROXY_BODY_BYTES {
        send_bytes(request, 413, "application/json", br#"{"error":{"code":"payload_too_large","message":"Request body is too large."}}"#.to_vec());
        return;
    }
    let mut forwarded_headers: Vec<(String, String)> = Vec::new();
    for name in ["accept", "accept-language", "content-type", "idempotency-key", "x-openbot-browser", "range"] {
        if let Some(value) = request.headers().iter().find(|h| h.field.as_str().as_str().eq_ignore_ascii_case(name)) {
            forwarded_headers.push((name.to_string(), value.value.as_str().to_string()));
        }
    }
    let url = format!("{ACCOUNT_ORIGIN}{path}");
    let mut upstream = client.request(method, &url).header("Origin", ACCOUNT_ORIGIN).header("Referer", "https://openbot.run/app/");
    for (name, value) in forwarded_headers {
        upstream = upstream.header(name, value);
    }
    if !body.is_empty() {
        upstream = upstream.body(body);
    }
    match upstream.send() {
        Ok(response) => {
            let status = response.status().as_u16();
            let content_type = response
                .headers()
                .get("content-type")
                .and_then(|value| value.to_str().ok())
                .unwrap_or("application/json")
                .to_string();
            let cache = response
                .headers()
                .get("cache-control")
                .and_then(|value| value.to_str().ok())
                .map(str::to_string);
            let disposition = response
                .headers()
                .get("content-disposition")
                .and_then(|value| value.to_str().ok())
                .map(str::to_string);
            let bytes = response.bytes().unwrap_or_default().to_vec();
            let mut reply = Response::from_data(bytes)
                .with_status_code(StatusCode(status))
                .with_header(header("Content-Type", &content_type))
                .with_header(header("X-Content-Type-Options", "nosniff"))
                .with_header(header("Referrer-Policy", "no-referrer"));
            if let Some(cache) = cache {
                reply = reply.with_header(header("Cache-Control", &cache));
            }
            if let Some(disposition) = disposition {
                reply = reply.with_header(header("Content-Disposition", &disposition));
            }
            let _ = request.respond(reply);
        }
        Err(_) => {
            send_bytes(
                request,
                502,
                "application/json",
                br#"{"error":{"code":"account_service_unavailable","message":"The OpenBot account service is not reachable."}}"#.to_vec(),
            );
        }
    }
}

fn handle_request(request: Request, client: &reqwest::blocking::Client) {
    let path = request.url().to_string();
    if path.starts_with("/api/browser/") {
        proxy_account_request(request, client);
    } else {
        serve_asset(request);
    }
}

fn configured_port() -> u16 {
    std::env::var("OPENBOT_NATIVE_PORT")
        .ok()
        .and_then(|value| value.parse::<u16>().ok())
        .unwrap_or(0)
}

fn start_local_server() -> u16 {
    let (tx, rx) = mpsc::channel();
    let requested_port = configured_port();
    thread::spawn(move || {
        let server = match Server::http(("127.0.0.1", requested_port)) {
            Ok(server) => server,
            Err(error) => {
                eprintln!("OpenBot Native local server failed: {error}");
                return;
            }
        };
        let port = match server.server_addr().to_ip() {
            Some(addr) => addr.port(),
            None => return,
        };
        let client = match reqwest::blocking::Client::builder()
            .cookie_store(true)
            .redirect(reqwest::redirect::Policy::none())
            .build()
        {
            Ok(client) => client,
            Err(error) => {
                eprintln!("OpenBot Native HTTP client failed: {error}");
                return;
            }
        };
        if tx.send(port).is_err() {
            return;
        }
        for request in server.incoming_requests() {
            handle_request(request, &client);
        }
    });
    rx.recv().unwrap_or(0)
}

pub fn run() {
    let port = start_local_server();
    let start_url = format!("http://127.0.0.1:{port}/app/");
    tauri::Builder::default()
        .setup(move |app| {
            let url: tauri::Url = start_url.parse().expect("valid local app URL");
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(url))
                .title("OpenBot Native")
                .inner_size(1280.0, 820.0)
                .min_inner_size(380.0, 600.0)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running OpenBot Native");
}
