export function PageSpinner() {
  return (
    <div className="flex-1 flex items-center justify-center py-24" role="status" aria-label="Loading">
      <span className="w-10 h-10 rounded-full border-4 border-primary-container border-t-primary animate-spin" />
    </div>
  );
}
