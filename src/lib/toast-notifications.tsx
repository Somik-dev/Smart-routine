"use client";

import { useState, type FormEvent } from "react";
import { toast, type Id } from "react-toastify";

export function notifySuccess(message: string) {
  if (message) toast.success(message, { ariaLabel: `সফল: ${message}` });
}

export function notifyError(message: string) {
  if (message) toast.error(message, { ariaLabel: `সমস্যা: ${message}` });
}

export function notifyInfo(message: string) {
  if (message) toast.info(message, { ariaLabel: message });
}

export function confirmWithToast(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    let id: Id | undefined;
    let settled = false;
    const finish = (confirmed: boolean) => {
      if (settled) return;
      settled = true;
      resolve(confirmed);
      if (id !== undefined) toast.dismiss(id);
    };
    id = toast(
      <div className="routine-toast-dialog" role="alertdialog" aria-label="নিশ্চিতকরণ">
        <p>{message}</p>
        <div className="routine-toast-actions">
          <button type="button" className="routine-toast-cancel" onClick={() => finish(false)}>বাতিল</button>
          <button type="button" className="routine-toast-accept" onClick={() => finish(true)}>নিশ্চিত</button>
        </div>
      </div>,
      {
        autoClose: false,
        className: "routine-toast-action-toast",
        closeButton: false,
        closeOnClick: false,
        draggable: false,
        onClose: () => {
          if (!settled) { settled = true; resolve(false); }
        },
      },
    );
  });
}

function PromptToast({ message, onSubmit, onCancel }: { message: string; onSubmit: (value: string) => void; onCancel: () => void }) {
  const [value, setValue] = useState("");
  return <form className="routine-toast-dialog" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); onSubmit(value); }}>
    <label><span>{message}</span><input autoFocus value={value} onChange={(event) => setValue(event.target.value)} /></label>
    <div className="routine-toast-actions">
      <button type="button" className="routine-toast-cancel" onClick={onCancel}>বাতিল</button>
      <button type="submit" className="routine-toast-accept" disabled={!value.trim()}>চালিয়ে যান</button>
    </div>
  </form>;
}

export function promptWithToast(message: string): Promise<string | null> {
  return new Promise((resolve) => {
    let id: Id | undefined;
    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
      if (id !== undefined) toast.dismiss(id);
    };
    id = toast(<PromptToast message={message} onSubmit={(value) => finish(value)} onCancel={() => finish(null)} />, {
      autoClose: false,
      className: "routine-toast-action-toast",
      closeButton: false,
      closeOnClick: false,
      draggable: false,
      onClose: () => {
        if (!settled) { settled = true; resolve(null); }
      },
    });
  });
}
