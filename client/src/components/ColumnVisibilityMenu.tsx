import * as React from "react";
import { Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslation } from "@/lib/i18n";

export type ColumnOption = {
  id: string;
  label: string;
};

type ColumnVisibilityMenuProps = {
  columns: ColumnOption[];
  visible: Record<string, boolean>;
  onChange: (id: string, next: boolean) => void;
};

export function ColumnVisibilityMenu({
  columns,
  visible,
  onChange,
}: ColumnVisibilityMenuProps) {
  const { language } = useTranslation();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="shrink-0 h-9">
          <Columns3 className="h-4 w-4" />
          {language === "ar" ? "الأعمدة" : "Columns"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>
          {language === "ar" ? "إظهار الأعمدة" : "Toggle columns"}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {columns.map((column) => (
          <DropdownMenuCheckboxItem
            key={column.id}
            checked={visible[column.id] !== false}
            onCheckedChange={(checked) => onChange(column.id, !!checked)}
            onSelect={(e) => e.preventDefault()}
          >
            {column.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function useColumnVisibility(columns: ColumnOption[]) {
  const [visible, setVisible] = React.useState<Record<string, boolean>>(() =>
    Object.fromEntries(columns.map((c) => [c.id, true]))
  );

  const toggle = (id: string, next: boolean) => {
    setVisible((prev) => ({ ...prev, [id]: next }));
  };

  const isVisible = (id: string) => visible[id] !== false;

  return { visible, toggle, isVisible };
}
