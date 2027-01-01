import type { IconProps } from '../types'

export function StripeColor({ size = '1em', width, height, ...props }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width ?? size}
      height={height ?? size}
      viewBox="0 0 512 512"
      fill="none"
      {...props}
    >
      <rect width="512" height="512" rx="88" fill="#533AFD"/><path fillRule="evenodd" clipRule="evenodd" d="M120 392L392 334.317V120L120 178.357V392Z" fill="#FFFFFF"/>
    </svg>
  )
}
