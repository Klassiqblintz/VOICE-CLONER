import * as React from "react";
import { cn } from "@/lib/utils";

type TabsProps = React.HTMLAttributes<HTMLDivElement> & {
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  children?: React.ReactNode;
};

type TabsListProps = React.HTMLAttributes<HTMLDivElement>;

type TabsTriggerProps = React.HTMLAttributes<HTMLButtonElement> & {
  value: string;
};

type TabsContentProps = React.HTMLAttributes<HTMLDivElement> & {
  value: string;
};

function Tabs({ className, defaultValue, value: valueProp, onValueChange, children }: TabsProps) {
  const [internalValue, setInternalValue] = React.useState(defaultValue ?? "");
  const currentValue = valueProp ?? internalValue;

  const handleChange = React.useCallback((newValue: string) => {
    if (valueProp === undefined) {
      setInternalValue(newValue);
    }
    if (onValueChange) {
      onValueChange(newValue);
    }
  }, [valueProp, onValueChange]);

  const contextValue = React.useMemo(
    () => ({ value: currentValue, onValueChange: handleChange }),
    [currentValue, handleChange]
  );

  return (
    <TabsContext.Provider value={contextValue}>
      <div className={cn("w-full", className)}>{children}</div>
    </TabsContext.Provider>
  );
}
Tabs.displayName = "Tabs";

const TabsContext = React.createContext<{
  value: string;
  onValueChange?: (newValue: string) => void;
}>({ value: "", onValueChange: undefined });

const TabsList = React.forwardRef<HTMLDivElement, TabsListProps>(({ className, ...props }, ref) => {
  return (
    <div
      ref={ref}
      role="tablist"
      className={cn(
        "inline-flex gap-2 p-0.5 rounded-xl bg-muted border border-border",
        className
      )}
      {...props}
    />
  );
});
TabsList.displayName = "TabsList";

function TabsTrigger({ className, value, ...props }: TabsTriggerProps) {
  const context = React.useContext(TabsContext);
  const isActive = context.value === value;

  return (
    <button
      role="tab"
      aria-selected={isActive}
      data-state={isActive ? "active" : "inactive"}
      className={cn(
        "flex cursor-pointer items-center rounded-md px-3 py-1.5 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        isActive
          ? "bg-card text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
        className
      )}
      onClick={() => context.onValueChange?.(value)}
      {...props}
    />
  );
}
TabsTrigger.displayName = "TabsTrigger";

function TabsContent({ className, value, children }: TabsContentProps) {
  const context = React.useContext(TabsContext);
  const isActive = context.value === value;

  if (!isActive) return null;

  return (
    <div
      role="tabpanel"
      className={cn("mt-2", className)}
      data-state={isActive ? "active" : "inactive"}
    >
      {children}
    </div>
  );
}
TabsContent.displayName = "TabsContent";

export { Tabs, TabsList, TabsTrigger, TabsContent };
