import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function scoreColor(score: number): string {
  if (score >= 75) return "text-green-600";
  if (score >= 50) return "text-yellow-600";
  return "text-red-500";
}

export function scoreBg(score: number): string {
  if (score >= 75) return "bg-green-100 text-green-800";
  if (score >= 50) return "bg-yellow-100 text-yellow-800";
  return "bg-red-100 text-red-700";
}

export function recColor(rec: string): string {
  const map: Record<string, string> = {
    "Strongly Recommend": "bg-green-100 text-green-800",
    Recommend:            "bg-blue-100 text-blue-800",
    Consider:             "bg-yellow-100 text-yellow-800",
    "Not Recommended":    "bg-red-100 text-red-700",
  };
  return map[rec] ?? "bg-gray-100 text-gray-700";
}
