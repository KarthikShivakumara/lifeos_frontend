import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function apiUrl(path: string) {
  let base = process.env.NEXT_PUBLIC_API_BASE_URL
  if (!base) {
    if (typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
      base = "http://localhost:8000/api/v1"
    } else {
      base = "https://lifeos-api-13dc.onrender.com/api/v1"
    }
  }
  return `${base.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`
}

