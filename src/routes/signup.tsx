import { createFileRoute } from '@tanstack/react-router'
import { AuthForm, authSearch } from '@/components/auth-forms'
import { getSessionUser } from '@/lib/session'
export const Route = createFileRoute('/signup')({ validateSearch: authSearch, loader: () => getSessionUser(), component: Signup })
function Signup() { return <AuthForm mode="signup" viewer={Route.useLoaderData()} search={Route.useSearch()}/> }
