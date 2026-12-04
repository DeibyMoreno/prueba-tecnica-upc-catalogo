import type { ComponentProps } from "react"

import { Button } from "@/components/ui/button"

type ButtonProps = ComponentProps<typeof Button>

export interface LoadingButtonProps extends ButtonProps {
  isLoading?: boolean
  loadingText?: string
}

export function LoadingButton({
  isLoading = false,
  loadingText = "Procesando…",
  disabled,
  children,
  ...props
}: LoadingButtonProps) {
  return (
    <Button
      disabled={disabled || isLoading}
      aria-busy={isLoading ? true : undefined}
      {...props}
    >
      {isLoading ? loadingText : children}
    </Button>
  )
}
