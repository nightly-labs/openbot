import * as shapes from "@openbot/brand/icons";
import { mobileIconShapes } from "@openbot/brand/mobile-icon-shapes";
import Svg, { Ellipse, Path, Rect, Circle as SvgCircle, type SvgProps } from "react-native-svg";

type IconProps = SvgProps & {
  size?: number | string;
  absoluteStrokeWidth?: boolean;
};

const elements = {
  path: Path,
  rect: Rect,
  circle: SvgCircle,
  ellipse: Ellipse,
};

function createIcon(parts: readonly shapes.IconShape[]) {
  const drawing = parts.map(([tag, attributes]) => {
    if (attributes.opacity === "0") return null;
    const Shape = elements[tag];
    const {
      class: _class,
      "data-icon-motion": _motion,
      "vector-effect": _effect,
      "stroke-width": strokeWidth,
      "stroke-dasharray": strokeDasharray,
      ...geometry
    } = attributes;
    return (
      <Shape
        key={geometry.d ?? `${tag}-${geometry.x ?? geometry.cx}-${geometry.y ?? geometry.cy}-${geometry.r}`}
        {...geometry}
        strokeWidth={strokeWidth}
        strokeDasharray={strokeDasharray}
      />
    );
  });
  return function OpenBotIcon({
    size = 24,
    color = "currentColor",
    strokeWidth = 1.5,
    absoluteStrokeWidth = true,
    children,
    ...props
  }: IconProps) {
    const width = Number(size);
    const stroke = absoluteStrokeWidth && width > 0 ? (Number(strokeWidth) * 20) / width : strokeWidth;
    return (
      <Svg
        viewBox="0 0 20 20"
        width={size}
        height={size}
        color={color}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...props}
      >
        {drawing}
        {children}
      </Svg>
    );
  };
}

export type OpenBotIcon = ReturnType<typeof createIcon>;

export const AlarmClock = /*#__PURE__*/ createIcon(shapes.AlarmClock);
export const AppWindow = /*#__PURE__*/ createIcon(shapes.AppWindow);
export const Archive = /*#__PURE__*/ createIcon(shapes.Archive);
export const ArrowDown = /*#__PURE__*/ createIcon(shapes.ArrowDown);
export const ArrowDownUp = /*#__PURE__*/ createIcon(mobileIconShapes.ArrowDownUp);
export const ArrowLeft = /*#__PURE__*/ createIcon(shapes.ArrowLeft);
export const ArrowLeftRight = /*#__PURE__*/ createIcon(shapes.ArrowLeftRight);
export const ArrowRight = /*#__PURE__*/ createIcon(shapes.ArrowRight);
export const ArrowRightLeft = /*#__PURE__*/ createIcon(mobileIconShapes.ArrowRightLeft);
export const ArrowUp = /*#__PURE__*/ createIcon(shapes.ArrowUp);
export const ArrowUpDown = /*#__PURE__*/ createIcon(mobileIconShapes.ArrowUpDown);
export const ArrowUpToLine = /*#__PURE__*/ createIcon(mobileIconShapes.ArrowUpToLine);
export const AtSign = /*#__PURE__*/ createIcon(shapes.AtSign);
export const AudioLines = /*#__PURE__*/ createIcon(shapes.AudioLines);
export const AudioWaveform = /*#__PURE__*/ createIcon(mobileIconShapes.AudioWaveform);
export const Ban = /*#__PURE__*/ createIcon(shapes.Ban);
export const Bell = /*#__PURE__*/ createIcon(shapes.Bell);
export const BellOff = /*#__PURE__*/ createIcon(shapes.BellOff);
export const BellRing = /*#__PURE__*/ createIcon(mobileIconShapes.BellRing);
export const Blocks = /*#__PURE__*/ createIcon(shapes.Blocks);
export const BookBookmark = /*#__PURE__*/ createIcon(shapes.BookMarked);
export const BookOpen = /*#__PURE__*/ createIcon(shapes.BookOpen);
export const Bookmark = /*#__PURE__*/ createIcon(mobileIconShapes.Bookmark);
export const BookmarkPlus = /*#__PURE__*/ createIcon(mobileIconShapes.BookmarkPlus);
export const BookmarkX = /*#__PURE__*/ createIcon(mobileIconShapes.BookmarkX);
export const Bot = /*#__PURE__*/ createIcon(shapes.Bot);
export const Brain = /*#__PURE__*/ createIcon(shapes.Brain);
export const BrainCog = /*#__PURE__*/ createIcon(mobileIconShapes.BrainCog);
export const BriefcaseBusiness = /*#__PURE__*/ createIcon(shapes.BriefcaseBusiness);
export const Calendar = /*#__PURE__*/ createIcon(shapes.CalendarDays);
export const CalendarCheck = /*#__PURE__*/ createIcon(mobileIconShapes.CalendarCheck);
export const CalendarClock = /*#__PURE__*/ createIcon(shapes.CalendarClock);
export const CalendarPlus = /*#__PURE__*/ createIcon(mobileIconShapes.CalendarPlus);
export const CalendarX2 = /*#__PURE__*/ createIcon(mobileIconShapes.CalendarX2);
export const Camera = /*#__PURE__*/ createIcon(shapes.Camera);
export const ChartArea = /*#__PURE__*/ createIcon(shapes.ChartArea);
export const ChartColumn = /*#__PURE__*/ createIcon(shapes.ChartNoAxesColumnIncreasing);
export const Check = /*#__PURE__*/ createIcon(shapes.Check);
export const ChevronDown = /*#__PURE__*/ createIcon(shapes.ChevronDown);
export const ChevronLeft = /*#__PURE__*/ createIcon(shapes.ChevronLeft);
export const ChevronRight = /*#__PURE__*/ createIcon(shapes.ChevronRight);
export const ChevronUp = /*#__PURE__*/ createIcon(shapes.ChevronUp);
export const ChevronsDownUp = /*#__PURE__*/ createIcon(shapes.ChevronsDownUp);
export const ChevronsUpDown = /*#__PURE__*/ createIcon(shapes.ChevronsUpDown);
export const Circle = /*#__PURE__*/ createIcon(shapes.Circle);
export const CircleAlert = /*#__PURE__*/ createIcon(shapes.CircleAlert);
export const CircleArrowDown = /*#__PURE__*/ createIcon(shapes.CircleArrowDown);
export const CircleArrowUp = /*#__PURE__*/ createIcon(mobileIconShapes.CircleArrowUp);
export const CircleCheck = /*#__PURE__*/ createIcon(shapes.CircleCheck);
export const CirclePause = /*#__PURE__*/ createIcon(shapes.CirclePause);
export const CirclePlus = /*#__PURE__*/ createIcon(shapes.CirclePlus);
export const CircleQuestionMark = /*#__PURE__*/ createIcon(shapes.CircleQuestionMark);
export const CircleSlash = /*#__PURE__*/ createIcon(mobileIconShapes.CircleSlash);
export const CircleStop = /*#__PURE__*/ createIcon(mobileIconShapes.CircleStop);
export const CircleX = /*#__PURE__*/ createIcon(shapes.CircleX);
export const ClipboardList = /*#__PURE__*/ createIcon(mobileIconShapes.ClipboardList);
export const ClipboardPaste = /*#__PURE__*/ createIcon(shapes.ClipboardPaste);
export const Clock = /*#__PURE__*/ createIcon(shapes.Clock3);
export const Clock3 = /*#__PURE__*/ createIcon(shapes.Clock3);
export const Cloud = /*#__PURE__*/ createIcon(shapes.Cloud);
export const Code = /*#__PURE__*/ createIcon(shapes.Code);
export const CodeXml = /*#__PURE__*/ createIcon(mobileIconShapes.CodeXml);
export const Coins = /*#__PURE__*/ createIcon(mobileIconShapes.Coins);
export const Command = /*#__PURE__*/ createIcon(shapes.Command);
export const Copy = /*#__PURE__*/ createIcon(shapes.Copy);
export const CopyPlus = /*#__PURE__*/ createIcon(shapes.CopyPlus);
export const CornerDownLeft = /*#__PURE__*/ createIcon(shapes.CornerDownLeft);
export const CornerDownRight = /*#__PURE__*/ createIcon(mobileIconShapes.CornerDownRight);
export const CornerLeftUp = /*#__PURE__*/ createIcon(mobileIconShapes.CornerLeftUp);
export const CornerUpRight = /*#__PURE__*/ createIcon(mobileIconShapes.CornerUpRight);
export const Cpu = /*#__PURE__*/ createIcon(shapes.Cpu);
export const CreditCard = /*#__PURE__*/ createIcon(shapes.CreditCard);
export const Crop = /*#__PURE__*/ createIcon(mobileIconShapes.Crop);
export const Crosshair = /*#__PURE__*/ createIcon(mobileIconShapes.Crosshair);
export const Crown = /*#__PURE__*/ createIcon(shapes.Crown);
export const Delete = /*#__PURE__*/ createIcon(mobileIconShapes.Delete);
export const Dices = /*#__PURE__*/ createIcon(mobileIconShapes.Dices);
export const Download = /*#__PURE__*/ createIcon(shapes.Download);
export const Earth = /*#__PURE__*/ createIcon(shapes.Globe2);
export const Ellipsis = /*#__PURE__*/ createIcon(shapes.Ellipsis);
export const EllipsisVertical = /*#__PURE__*/ createIcon(mobileIconShapes.EllipsisVertical);
export const ExternalLink = /*#__PURE__*/ createIcon(shapes.ExternalLink);
export const Eye = /*#__PURE__*/ createIcon(shapes.Eye);
export const EyeOff = /*#__PURE__*/ createIcon(shapes.EyeOff);
export const File = /*#__PURE__*/ createIcon(shapes.File);
export const FileCode = /*#__PURE__*/ createIcon(mobileIconShapes.FileCode);
export const FileImage = /*#__PURE__*/ createIcon(mobileIconShapes.FileImage);
export const FilePlay = /*#__PURE__*/ createIcon(mobileIconShapes.FilePlay);
export const FileSpreadsheet = /*#__PURE__*/ createIcon(mobileIconShapes.FileSpreadsheet);
export const FileText = /*#__PURE__*/ createIcon(shapes.FileText);
export const Files = /*#__PURE__*/ createIcon(mobileIconShapes.Files);
export const Film = /*#__PURE__*/ createIcon(shapes.Film);
export const Fingerprint = /*#__PURE__*/ createIcon(mobileIconShapes.Fingerprint);
export const FoldVertical = /*#__PURE__*/ createIcon(mobileIconShapes.FoldVertical);
export const Folder = /*#__PURE__*/ createIcon(shapes.Folder);
export const FolderOpen = /*#__PURE__*/ createIcon(shapes.FolderOpen);
export const FolderPlus = /*#__PURE__*/ createIcon(shapes.FolderPlus);
export const Forward = /*#__PURE__*/ createIcon(mobileIconShapes.Forward);
export const GalleryVerticalEnd = /*#__PURE__*/ createIcon(shapes.GalleryVerticalEnd);
export const Gauge = /*#__PURE__*/ createIcon(shapes.Gauge);
export const Gift = /*#__PURE__*/ createIcon(shapes.Gift);
export const GitBranch = /*#__PURE__*/ createIcon(mobileIconShapes.GitBranch);
export const GitCommitHorizontal = /*#__PURE__*/ createIcon(shapes.GitCommitHorizontal);
export const GitFork = /*#__PURE__*/ createIcon(mobileIconShapes.GitFork);
export const GitPullRequest = /*#__PURE__*/ createIcon(shapes.GitPullRequest);
export const Globe = /*#__PURE__*/ createIcon(shapes.Globe2);
export const Grab = /*#__PURE__*/ createIcon(mobileIconShapes.Grab);
export const GripVertical = /*#__PURE__*/ createIcon(shapes.GripVertical);
export const Hand = /*#__PURE__*/ createIcon(shapes.Hand);
export const HardDrive = /*#__PURE__*/ createIcon(shapes.HardDrive);
export const Hash = /*#__PURE__*/ createIcon(shapes.Hash);
export const HeartPulse = /*#__PURE__*/ createIcon(shapes.HeartPulse);
export const History = /*#__PURE__*/ createIcon(shapes.History);
export const Hourglass = /*#__PURE__*/ createIcon(shapes.Hourglass);
export const House = /*#__PURE__*/ createIcon(mobileIconShapes.House);
export const Image = /*#__PURE__*/ createIcon(shapes.Image);
export const ImageOff = /*#__PURE__*/ createIcon(mobileIconShapes.ImageOff);
export const ImagePlus = /*#__PURE__*/ createIcon(mobileIconShapes.ImagePlus);
export const Images = /*#__PURE__*/ createIcon(mobileIconShapes.Images);
export const Inbox = /*#__PURE__*/ createIcon(shapes.Inbox);
export const Info = /*#__PURE__*/ createIcon(shapes.Info);
export const KeyRound = /*#__PURE__*/ createIcon(shapes.KeyRound);
export const Keyboard = /*#__PURE__*/ createIcon(shapes.Keyboard);
export const KeyboardOff = /*#__PURE__*/ createIcon(mobileIconShapes.KeyboardOff);
export const Languages = /*#__PURE__*/ createIcon(mobileIconShapes.Languages);
export const Layers = /*#__PURE__*/ createIcon(shapes.Layers);
export const Layers2 = /*#__PURE__*/ createIcon(shapes.Layers);
export const LayoutDashboard = /*#__PURE__*/ createIcon(shapes.LayoutDashboard);
export const LayoutGrid = /*#__PURE__*/ createIcon(shapes.LayoutGrid);
export const LifeBuoy = /*#__PURE__*/ createIcon(shapes.LifeBuoy);
export const Link = /*#__PURE__*/ createIcon(shapes.Link2);
export const Link2 = /*#__PURE__*/ createIcon(shapes.Link2);
export const Link2Off = /*#__PURE__*/ createIcon(shapes.Link2Off);
export const List = /*#__PURE__*/ createIcon(shapes.List);
export const ListChecks = /*#__PURE__*/ createIcon(shapes.ListChecks);
export const ListRestart = /*#__PURE__*/ createIcon(mobileIconShapes.ListRestart);
export const LoaderCircle = /*#__PURE__*/ createIcon(shapes.LoaderCircle);
export const Lock = /*#__PURE__*/ createIcon(shapes.Lock);
export const LockKeyhole = /*#__PURE__*/ createIcon(mobileIconShapes.LockKeyhole);
export const LogIn = /*#__PURE__*/ createIcon(shapes.LogIn);
export const LogOut = /*#__PURE__*/ createIcon(shapes.LogOut);
export const Mail = /*#__PURE__*/ createIcon(shapes.Mail);
export const MailBadge = /*#__PURE__*/ createIcon(mobileIconShapes.MailBadge);
export const MailDot = /*#__PURE__*/ createIcon(mobileIconShapes.MailDot);
export const MailOpen = /*#__PURE__*/ createIcon(mobileIconShapes.MailOpen);
export const MapPin = /*#__PURE__*/ createIcon(mobileIconShapes.MapPin);
export const MapPinOff = /*#__PURE__*/ createIcon(mobileIconShapes.MapPinOff);
export const Maximize2 = /*#__PURE__*/ createIcon(shapes.Maximize2);
export const Megaphone = /*#__PURE__*/ createIcon(shapes.Megaphone);
export const MemoryStick = /*#__PURE__*/ createIcon(shapes.MemoryStick);
export const MessageCircle = /*#__PURE__*/ createIcon(shapes.MessageCircle);
export const MessageCircleQuestionMark = /*#__PURE__*/ createIcon(shapes.MessageCircleQuestionMark);
export const MessageCircleX = /*#__PURE__*/ createIcon(mobileIconShapes.MessageCircleX);
export const MessageSquare = /*#__PURE__*/ createIcon(shapes.MessageSquare);
export const MessageSquareText = /*#__PURE__*/ createIcon(shapes.MessageSquareText);
export const MessagesSquare = /*#__PURE__*/ createIcon(shapes.MessagesSquare);
export const Mic = /*#__PURE__*/ createIcon(shapes.Mic);
export const MicOff = /*#__PURE__*/ createIcon(shapes.MicOff);
export const Minimize2 = /*#__PURE__*/ createIcon(shapes.Minimize2);
export const Minus = /*#__PURE__*/ createIcon(shapes.Minus);
export const Monitor = /*#__PURE__*/ createIcon(shapes.Monitor);
export const MonitorSmartphone = /*#__PURE__*/ createIcon(shapes.MonitorSmartphone);
export const MousePointer2 = /*#__PURE__*/ createIcon(shapes.MousePointer2);
export const MousePointerClick = /*#__PURE__*/ createIcon(shapes.MousePointerClick);
export const Move = /*#__PURE__*/ createIcon(mobileIconShapes.Move);
export const MoveDiagonal = /*#__PURE__*/ createIcon(mobileIconShapes.MoveDiagonal);
export const MoveDiagonal2 = /*#__PURE__*/ createIcon(mobileIconShapes.MoveDiagonal2);
export const MoveHorizontal = /*#__PURE__*/ createIcon(mobileIconShapes.MoveHorizontal);
export const MoveVertical = /*#__PURE__*/ createIcon(mobileIconShapes.MoveVertical);
export const Package = /*#__PURE__*/ createIcon(mobileIconShapes.Package);
export const PackageSearch = /*#__PURE__*/ createIcon(mobileIconShapes.PackageSearch);
export const Palette = /*#__PURE__*/ createIcon(shapes.Palette);
export const PanelLeft = /*#__PURE__*/ createIcon(shapes.PanelLeft);
export const Paperclip = /*#__PURE__*/ createIcon(shapes.Paperclip);
export const Pause = /*#__PURE__*/ createIcon(shapes.Pause);
export const PenLine = /*#__PURE__*/ createIcon(shapes.PencilLine);
export const Pencil = /*#__PURE__*/ createIcon(shapes.Pencil);
export const Phone = /*#__PURE__*/ createIcon(mobileIconShapes.Phone);
export const Pin = /*#__PURE__*/ createIcon(shapes.Pin);
export const PinOff = /*#__PURE__*/ createIcon(shapes.PinOff);
export const Play = /*#__PURE__*/ createIcon(shapes.Play);
export const PlugZap = /*#__PURE__*/ createIcon(mobileIconShapes.PlugZap);
export const Plus = /*#__PURE__*/ createIcon(shapes.Plus);
export const Pointer = /*#__PURE__*/ createIcon(mobileIconShapes.Pointer);
export const Power = /*#__PURE__*/ createIcon(shapes.Power);
export const Puzzle = /*#__PURE__*/ createIcon(shapes.Puzzle);
export const Radio = /*#__PURE__*/ createIcon(mobileIconShapes.Radio);
export const RadioTower = /*#__PURE__*/ createIcon(mobileIconShapes.RadioTower);
export const RefreshCcw = /*#__PURE__*/ createIcon(mobileIconShapes.RefreshCcw);
export const RefreshCw = /*#__PURE__*/ createIcon(shapes.RefreshCw);
export const Repeat = /*#__PURE__*/ createIcon(shapes.Repeat);
export const Reply = /*#__PURE__*/ createIcon(shapes.Reply);
export const RotateCcw = /*#__PURE__*/ createIcon(shapes.RotateCcw);
export const RotateCcwClock = /*#__PURE__*/ createIcon(mobileIconShapes.RotateCcwClock);
export const RotateCcwKey = /*#__PURE__*/ createIcon(mobileIconShapes.RotateCcwKey);
export const RotateCw = /*#__PURE__*/ createIcon(mobileIconShapes.RotateCw);
export const Scale = /*#__PURE__*/ createIcon(mobileIconShapes.Scale);
export const ScanFace = /*#__PURE__*/ createIcon(mobileIconShapes.ScanFace);
export const ScanLine = /*#__PURE__*/ createIcon(shapes.ScanLine);
export const ScanQrCode = /*#__PURE__*/ createIcon(mobileIconShapes.ScanQrCode);
export const ScanText = /*#__PURE__*/ createIcon(mobileIconShapes.ScanText);
export const Search = /*#__PURE__*/ createIcon(shapes.Search);
export const Send = /*#__PURE__*/ createIcon(shapes.Send);
export const Server = /*#__PURE__*/ createIcon(shapes.Server);
export const Settings = /*#__PURE__*/ createIcon(shapes.Settings);
export const Share = /*#__PURE__*/ createIcon(mobileIconShapes.Share);
export const Share2 = /*#__PURE__*/ createIcon(shapes.Share2);
export const Sheet = /*#__PURE__*/ createIcon(shapes.Table2);
export const Shield = /*#__PURE__*/ createIcon(mobileIconShapes.Shield);
export const ShieldAlert = /*#__PURE__*/ createIcon(mobileIconShapes.ShieldAlert);
export const ShieldCheck = /*#__PURE__*/ createIcon(shapes.ShieldCheck);
export const Shuffle = /*#__PURE__*/ createIcon(shapes.Shuffle);
export const SlidersHorizontal = /*#__PURE__*/ createIcon(shapes.SlidersHorizontal);
export const Smartphone = /*#__PURE__*/ createIcon(shapes.Smartphone);
export const Smile = /*#__PURE__*/ createIcon(shapes.Smile);
export const SmilePlus = /*#__PURE__*/ createIcon(mobileIconShapes.SmilePlus);
export const Sparkles = /*#__PURE__*/ createIcon(shapes.Sparkles);
export const Square = /*#__PURE__*/ createIcon(shapes.Square);
export const SquareMenu = /*#__PURE__*/ createIcon(mobileIconShapes.SquareMenu);
export const SquareMousePointer = /*#__PURE__*/ createIcon(mobileIconShapes.SquareMousePointer);
export const SquarePen = /*#__PURE__*/ createIcon(mobileIconShapes.SquarePen);
export const Star = /*#__PURE__*/ createIcon(shapes.Star);
export const StarOff = /*#__PURE__*/ createIcon(shapes.StarOff);
export const StickyNote = /*#__PURE__*/ createIcon(shapes.StickyNote);
export const Store = /*#__PURE__*/ createIcon(shapes.Store);
export const Sun = /*#__PURE__*/ createIcon(shapes.Sun);
export const SwitchCamera = /*#__PURE__*/ createIcon(mobileIconShapes.SwitchCamera);
export const Table2 = /*#__PURE__*/ createIcon(shapes.Table2);
export const TextCursor = /*#__PURE__*/ createIcon(mobileIconShapes.TextCursor);
export const TextWrap = /*#__PURE__*/ createIcon(shapes.WrapText);
export const Ticket = /*#__PURE__*/ createIcon(mobileIconShapes.Ticket);
export const Trash2 = /*#__PURE__*/ createIcon(shapes.Trash2);
export const TriangleAlert = /*#__PURE__*/ createIcon(shapes.TriangleAlert);
export const Undo2 = /*#__PURE__*/ createIcon(shapes.Undo2);
export const Upload = /*#__PURE__*/ createIcon(shapes.Upload);
export const UserCheck = /*#__PURE__*/ createIcon(shapes.UserCheck);
export const UserMinus = /*#__PURE__*/ createIcon(mobileIconShapes.UserMinus);
export const UserPlus = /*#__PURE__*/ createIcon(shapes.UserPlus);
export const UserRound = /*#__PURE__*/ createIcon(shapes.UserRound);
export const UserRoundCheck = /*#__PURE__*/ createIcon(shapes.UserCheck);
export const UserRoundCog = /*#__PURE__*/ createIcon(mobileIconShapes.UserRoundCog);
export const UserRoundPlus = /*#__PURE__*/ createIcon(shapes.UserPlus);
export const UserX = /*#__PURE__*/ createIcon(mobileIconShapes.UserX);
export const Users = /*#__PURE__*/ createIcon(shapes.UsersRound);
export const UsersRound = /*#__PURE__*/ createIcon(shapes.UsersRound);
export const Variable = /*#__PURE__*/ createIcon(mobileIconShapes.Variable);
export const Vibrate = /*#__PURE__*/ createIcon(mobileIconShapes.Vibrate);
export const VideoOff = /*#__PURE__*/ createIcon(mobileIconShapes.VideoOff);
export const Volume1 = /*#__PURE__*/ createIcon(mobileIconShapes.Volume1);
export const Volume2 = /*#__PURE__*/ createIcon(shapes.Volume2);
export const VolumeX = /*#__PURE__*/ createIcon(shapes.VolumeX);
export const WandSparkles = /*#__PURE__*/ createIcon(shapes.WandSparkles);
export const Waypoints = /*#__PURE__*/ createIcon(shapes.Waypoints);
export const Webhook = /*#__PURE__*/ createIcon(shapes.Webhook);
export const WifiOff = /*#__PURE__*/ createIcon(shapes.WifiOff);
export const Workflow = /*#__PURE__*/ createIcon(shapes.Workflow);
export const X = /*#__PURE__*/ createIcon(shapes.X);
export const Zap = /*#__PURE__*/ createIcon(shapes.Zap);
export const ZapOff = /*#__PURE__*/ createIcon(mobileIconShapes.ZapOff);
export const ZoomIn = /*#__PURE__*/ createIcon(mobileIconShapes.ZoomIn);
export const ZoomOut = /*#__PURE__*/ createIcon(mobileIconShapes.ZoomOut);
