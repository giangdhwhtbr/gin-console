import { MarkdownText } from "./MarkdownText";

export function TextSection({ title, text }: { title: string; text: string | null }) {
  if (text === null) return null;
  return (
    <section className="flex flex-col gap-2.5 border-t border-border/70 pt-5">
      <h2 className="text-base font-bold tracking-tight text-foreground">{title}</h2>
      <MarkdownText text={text} />
    </section>
  );
}
