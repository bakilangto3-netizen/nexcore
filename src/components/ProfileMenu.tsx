"use client";

import { useEffect, useRef, useState } from "react";

type ProfileMenuProps = {
  displayName: string;
  email: string;
  avatarUrl?: string | null;
  onSignOut: () => void;
};

export default function ProfileMenu({ displayName, email, avatarUrl, onSignOut }: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function closeOutside(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function closeEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, []);

  const initials = displayName.trim().slice(0, 1).toUpperCase() || "N";

  return (
    <div className="nex-profile-menu" ref={rootRef}>
      <button type="button" className="nex-profile-trigger" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(value => !value)}>
        {avatarUrl ? <img src={avatarUrl} alt="" className="nex-profile-avatar"/> : <span className="nex-profile-avatar nex-profile-initial">{initials}</span>}
        <span className="nex-profile-trigger-copy"><b>{displayName}</b><small>MY ACCOUNT</small></span>
        <span className="nex-profile-chevron" aria-hidden="true">⌄</span>
      </button>
      {open && <div className="nex-profile-dropdown" role="menu">
        <div className="nex-profile-dropdown-head">
          <b>{displayName}</b>
          <span>{email || "NEXCORE player"}</span>
        </div>
        <a href="/profile" role="menuitem" onClick={() => setOpen(false)}><span>◎</span> Player profile <b>↗</b></a>
        <a href="/profile#account-security" role="menuitem" onClick={() => setOpen(false)}><span>◇</span> Account security <b>↗</b></a>
        <button type="button" role="menuitem" onClick={onSignOut}><span>↪</span> Sign out</button>
      </div>}
    </div>
  );
}
