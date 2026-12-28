import { Moon, Sun } from "lucide-react";
import { toggleTheme, useTheme } from "../../state/theme";
import { transition } from "./motion";

export function ThemeButton() {
  const theme = useTheme();
  const label = theme === "dark" ? "Usar modo claro" : "Usar modo oscuro";
  return (
    <button type="button" className="icon-button" onClick={() => void transition("theme", toggleTheme)} aria-label={label} data-tip={label}>
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
