import { type PropsWithChildren } from 'react';

export const AdminCard = ({
  title,
  children,
}: PropsWithChildren<{ title: string }>) => (
  <div className="flex flex-col gap-4 rounded-[12px] border-[1px] border-white p-5">
    <div className="text-2xl">{title}</div>
    {children}
  </div>
);

export const Field = ({
  label,
  children,
}: PropsWithChildren<{ label: string }>) => (
  <label className="flex flex-col gap-1 text-sm text-[#8C98A9]">
    {label}
    {children}
  </label>
);
