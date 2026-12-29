export function LeaveLabel({ text }: { text: string }) {
  return (
    <p className="rounded-md border border-dashed bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
      {text}
    </p>
  );
}
