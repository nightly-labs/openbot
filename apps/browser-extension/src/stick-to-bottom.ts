const END_SLACK = 24;

export interface StickToBottom {
  follow: () => void;
  stop: () => void;
}

export function stickToBottom(list: HTMLElement): StickToBottom {
  let atEnd = true;
  let lastTop = list.scrollTop;
  const onScroll = () => {
    const top = list.scrollTop;
    if (list.scrollHeight - top - list.clientHeight <= END_SLACK) atEnd = true;
    else if (top < lastTop) atEnd = false;
    lastTop = top;
  };
  const resize = new ResizeObserver(() => {
    if (atEnd) list.scrollTop = list.scrollHeight;
  });
  const watchRows = () => {
    for (const row of list.children) resize.observe(row);
  };
  const rows = new MutationObserver(watchRows);
  watchRows();
  rows.observe(list, { childList: true });
  list.addEventListener("scroll", onScroll, { passive: true });
  return {
    follow: () => {
      atEnd = true;
      list.scrollTop = list.scrollHeight;
    },
    stop: () => {
      list.removeEventListener("scroll", onScroll);
      rows.disconnect();
      resize.disconnect();
    },
  };
}
