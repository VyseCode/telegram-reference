type P = { size?: number; className?: string };

function base(size: number, className?: string) {
  return { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, className, "aria-hidden": true };
}

export function SearchIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>);
}
export function MenuIcon({ size = 22, className }: P) {
  return (<svg {...base(size, className)}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
}
export function SendIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)} fill="currentColor" stroke="none"><path d="M3.4 20.4 21.8 12 3.4 3.6l2.7 6.8L14 12 6.1 13.6l-2.7 6.8Z" /></svg>);
}
export function SmileIcon({ size = 22, className }: P) {
  return (<svg {...base(size, className)}><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5c.8 1.2 2 1.8 3.5 1.8s2.7-.6 3.5-1.8" /><circle cx="9" cy="9.5" r="0.6" fill="currentColor" /><circle cx="15" cy="9.5" r="0.6" fill="currentColor" /></svg>);
}
export function PaperclipIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)}><path d="m19 11.5-8.2 8.2a5 5 0 0 1-7-7L12 4.5a3.5 3.5 0 0 1 5 5L9.2 17.3a2 2 0 0 1-2.8-2.8l7-7" /></svg>);
}
export function PhoneIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)}><path d="M5 4h4l1.5 4.5L8 10a12 12 0 0 0 6 6l1.5-2.5L20 15v4a1.5 1.5 0 0 1-1.6 1.5C10 19.8 4.2 14 3.5 5.6A1.5 1.5 0 0 1 5 4Z" /></svg>);
}
export function MoreIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)} fill="currentColor" stroke="none"><circle cx="12" cy="5" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="12" cy="19" r="1.6" /></svg>);
}
export function MoreHorizIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)} fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>);
}
export function BackIcon({ size = 22, className }: P) {
  return (<svg {...base(size, className)}><path d="M19 12H5m6-7-7 7 7 7" /></svg>);
}
export function CloseIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)}><path d="M6 6l12 12M18 6 6 18" /></svg>);
}
export function CheckIcon({ size = 14, className }: P) {
  return (<svg {...base(size, className)} strokeWidth={2.2}><path d="m4.5 12.5 5 5 10-11" /></svg>);
}
export function DoubleCheckIcon({ size = 16, className }: P) {
  return (<svg {...base(size, className)} strokeWidth={2}><path d="m2.5 13 4 4L14 9.5" /><path d="m10 17 1.5 1.5L19 11" /></svg>);
}
export function PinIcon({ size = 16, className }: P) {
  return (<svg {...base(size, className)}><path d="M9 4h6l-1 7 3 3v2H7v-2l3-3-1-7Z" /><path d="M12 16v5" /></svg>);
}
export function ReplyIcon({ size = 16, className }: P) {
  return (<svg {...base(size, className)}><path d="M9 17l-5-5 5-5" /><path d="M20 18v-6a4 4 0 0 0-4-4H4" /></svg>);
}
export function ForwardIcon({ size = 16, className }: P) {
  return (<svg {...base(size, className)}><path d="m15 17 5-5-5-5" /><path d="M4 18v-6a4 4 0 0 1 4-4h12" /></svg>);
}
export function EditIcon({ size = 16, className }: P) {
  return (<svg {...base(size, className)}><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17l-1 3Z" /><path d="m13.5 6.5 3 3" /></svg>);
}
export function TrashIcon({ size = 16, className }: P) {
  return (<svg {...base(size, className)}><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m3 0-1 13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 7" /><path d="M10 11v6M14 11v6" /></svg>);
}
export function EyeIcon({ size = 14, className }: P) {
  return (<svg {...base(size, className)}><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" /><circle cx="12" cy="12" r="3" /></svg>);
}
export function UsersIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" /><path d="M16 5.2a3.5 3.5 0 0 1 0 5.9M17.5 15.3c2 .6 3.4 2.2 4 4.7" /></svg>);
}
export function MegaphoneIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)}><path d="m3 11 14-5v12L3 13v-2Z" /><path d="M7 13v5a1.5 1.5 0 0 0 3 0v-4.2M17 9a4 4 0 0 1 0 6" /></svg>);
}
export function BookmarkIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)}><path d="M6 3.5h12V21l-6-4.5L6 21V3.5Z" /></svg>);
}
export function PlusIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)}><path d="M12 5v14M5 12h14" /></svg>);
}
export function SettingsIcon({ size = 20, className }: P) {
  return (<svg {...base(size, className)}><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" /></svg>);
}
export function LogoutIcon({ size = 18, className }: P) {
  return (<svg {...base(size, className)}><path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3" /><path d="m16 17 5-5-5-5M21 12H9" /></svg>);
}
export function WaveLogo({ size = 34, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect x="1" y="1" width="38" height="38" rx="11" fill="#3390ec" />
      <path d="M8 22c3-6 6-6 9 0s6 6 9 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path d="M8 15c3-5 6-5 9 0s6 5 9 0" fill="none" stroke="#bfe3ff" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}
