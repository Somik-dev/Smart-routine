"use client";

import { ToastContainer } from "react-toastify";

export default function ToastViewport() {
  return <ToastContainer
    position="top-center"
    autoClose={4500}
    closeOnClick={false}
    newestOnTop
    pauseOnFocusLoss
    pauseOnHover
    draggable
    limit={4}
    theme="colored"
    aria-label="অ্যাপের বার্তা"
  />;
}
