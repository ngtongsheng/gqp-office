export function HolidayLabel({ name }: { name: string }) {
  return (
    <p className="rounded-md bg-warn-bg px-2 py-1 text-xs font-semibold break-words whitespace-normal">
      {name}
    </p>
  );
}
