import { useState } from "react";
import { X } from "lucide-react";
import { cleanTag } from "../../core/note";

interface TagFieldProps { tags: string[]; suggestions: readonly string[]; onChange: (tags: string[]) => void }

// Etiquetas como fichas: Intro o coma añaden, Retroceso con el campo vacío quita la última
export function TagField({ tags, suggestions, onChange }: TagFieldProps) {
  const [draft, setDraft] = useState("");

  const commit = (value: string) => {
    const next = value.split(",").map(cleanTag).filter((tag) => tag && !tags.includes(tag));
    if (next.length) onChange([...tags, ...new Set(next)]);
    setDraft("");
  };

  return (
    <div className="tag-field">
      {tags.map((tag) => (
        <span className="tag" key={tag}>
          {tag}
          <button type="button" onClick={() => onChange(tags.filter((item) => item !== tag))} aria-label={`Quitar etiqueta ${tag}`}><X size={12} /></button>
        </span>
      ))}
      <input
        value={draft}
        list="tag-suggestions"
        placeholder={tags.length ? "Otra etiqueta" : "Añadir etiqueta"}
        aria-label="Añadir etiqueta"
        onChange={(event) => (event.target.value.includes(",") ? commit(event.target.value) : setDraft(event.target.value))}
        onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); commit(draft); }
          if (event.key === "Backspace" && !draft && tags.length) onChange(tags.slice(0, -1));
        }}
        onBlur={() => commit(draft)}
      />
      <datalist id="tag-suggestions">
        {suggestions.filter((tag) => !tags.includes(tag)).map((tag) => <option value={tag} key={tag} />)}
      </datalist>
    </div>
  );
}
