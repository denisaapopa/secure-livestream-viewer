import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { BlueprintAvatar } from './BlueprintAvatar';

export function LoginToggle() {
  const { isLoggedIn, login, logout, blueprintId } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close the menu on a click outside it or on Escape.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!isLoggedIn) {
    return (
      <button type="button" className="login-toggle" onClick={login}>
        Log in
      </button>
    );
  }

  return (
    <div className="account" ref={containerRef}>
      <button
        type="button"
        className="account__avatar"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
      >
        <BlueprintAvatar id={blueprintId} />
      </button>
      {open && (
        <div className="account__menu">
          <button
            type="button"
            className="account__menu-item"
            onClick={() => {
              setOpen(false);
              logout();
            }}
          >
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
