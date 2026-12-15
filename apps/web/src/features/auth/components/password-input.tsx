import { useState, type ComponentProps } from "react";
import { cn } from "cn";
import { Eye, EyeOff } from "lucide-react";

import { Input } from "@/components/ui/input";

type PasswordInputProps = Omit<ComponentProps<typeof Input>, "type">;

// A password <Input> with a show/hide (eye) button.
// All props, including the `ref` from react-hook-form's register(), go
// straight to the <input> (React 19: ref is a normal prop).
export function PasswordInput({ className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        // Room on the right so text never runs under the button.
        className={cn("pr-10", className)}
        {...props}
      />
      <button
        // type="button": a plain <button> inside a <form> is a SUBMIT button
        // by default, so clicking the eye would submit the form.
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        disabled={props.disabled}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
      >
        {visible ? (
          <EyeOff className="size-4" aria-hidden />
        ) : (
          <Eye className="size-4" aria-hidden />
        )}
      </button>
    </div>
  );
}
