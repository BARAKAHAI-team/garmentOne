export default function Loading() {
  return (
    <div className="shell py-12" role="status">
      <span className="sr-only">Loading journal…</span>
      <div className="bg-paper h-10 rounded-xl w-1/2 mb-6" />
      <div className="rounded-xl bg-paper h-72" />
    </div>
  );
}
