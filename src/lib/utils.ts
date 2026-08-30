import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number | undefined | null, currency = 'EGP'): string {
  const val = Number(amount || 0);
  return `${currency} ${val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export function formatDate(dateString: string | undefined | null, format = 'medium'): string {
  if (!dateString) return '—';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateString;
  }
}

export function calculateAge(dobString: string | undefined | null): number | null {
  if (!dobString) return null;
  try {
    const dob = new Date(dobString);
    if (isNaN(dob.getTime())) return null;
    const diffMs = Date.now() - dob.getTime();
    const ageDate = new Date(diffMs);
    return Math.abs(ageDate.getUTCFullYear() - 1970);
  } catch {
    return null;
  }
}

export function getPositionBadgeColor(position: string | undefined): string {
  if (!position) return 'bg-zinc-100 text-zinc-700 border-zinc-200';
  const pos = position.toUpperCase();
  if (pos === 'GK') return 'bg-amber-100 text-amber-800 border-amber-300';
  if (['CB', 'RB', 'LB', 'RWB', 'LWB'].includes(pos)) return 'bg-blue-100 text-blue-800 border-blue-300';
  if (['CDM', 'CM', 'CAM', 'RM', 'LM'].includes(pos)) return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  if (['RW', 'LW', 'ST', 'CF'].includes(pos)) return 'bg-rose-100 text-rose-800 border-rose-300';
  return 'bg-zinc-100 text-zinc-800 border-zinc-200';
}

export function getStatusBadgeColor(status: string | undefined): string {
  switch (status) {
    case 'active':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'trial':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'injured':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'on_hold':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    case 'archived':
      return 'bg-zinc-100 text-zinc-500 border-zinc-300';
    default:
      return 'bg-zinc-100 text-zinc-700 border-zinc-200';
  }
}

export function getAttendanceBadgeColor(status: string | undefined): string {
  switch (status) {
    case 'present':
      return 'bg-emerald-500 text-white';
    case 'late':
      return 'bg-amber-500 text-white';
    case 'excused':
      return 'bg-blue-500 text-white';
    case 'absent':
      return 'bg-rose-500 text-white';
    default:
      return 'bg-zinc-400 text-white';
  }
}
