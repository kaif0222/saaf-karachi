import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";

export function NotFoundPage({ what }: { what?: string }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center py-20 gap-3">
      <div className="w-16 h-16 rounded-3xl bg-surface-variant flex items-center justify-center">
        <Icon name="explore_off" className="text-[34px] text-on-surface-variant" />
      </div>
      <h1 className="font-display font-bold text-[1.8rem] text-navy">{what === "pile" ? "Pile not found" : "Page not found"}</h1>
      <p className="font-body text-body-lg text-on-surface-variant max-w-sm">
        {what === "pile" ? "It may have been removed, or the link is wrong." : "That link doesn't go anywhere."}
      </p>
      <Link to="/map" className="mt-2 px-6 py-3 rounded-2xl bg-primary text-on-primary font-label font-semibold text-label-lg">Back to the map</Link>
    </div>
  );
}
