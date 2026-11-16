import { cn } from "@/lib/utils";

type PageToolbarProps = {
  children: React.ReactNode;
  className?: string;
};

/** Shared search/filter toolbar layout for list pages */
export function PageToolbar({ children, className }: PageToolbarProps) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap",
        className
      )}
    >
      {children}
    </div>
  );
}

export const toolbarInputClassName = "w-full sm:max-w-sm h-9";
export const toolbarSelectClassName = "w-full sm:w-[180px] h-9";
