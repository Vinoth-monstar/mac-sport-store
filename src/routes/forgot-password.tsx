import { createFileRoute } from '@tanstack/react-router'
import { ForgotPassword } from '@/components/auth-forms'
export const Route = createFileRoute('/forgot-password')({ component: ForgotPassword })
