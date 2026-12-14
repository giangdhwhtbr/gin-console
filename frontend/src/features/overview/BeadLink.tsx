import { Link } from "@/app/Link";

const enc = encodeURIComponent;

export function BeadLink({ project, id, title = null }: { project: string; id: string; title?: string | null }) {
  return (
    <Link
      to={`/beads/${enc(project)}/${enc(id)}`}
      className="group/link min-w-0 rounded-sm font-medium text-foreground [overflow-wrap:anywhere] transition-colors duration-150 hover:text-identity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="font-mono text-13 font-normal text-muted-foreground transition-colors duration-150 group-hover/link:text-identity/80">{id}</span>
      {title !== null && ` ${title}`}
    </Link>
  );
}
