import { createFileRoute } from '@tanstack/react-router'
import { AuthForm, authSearch } from '@/components/auth-forms'
import { getSessionUser } from '@/lib/session'
export const Route = createFileRoute('/login')({ validateSearch: authSearch, loader: () => getSessionUser(), component: Login })
function Login() { return <AuthForm mode="login" viewer={Route.useLoaderData()} search={Route.useSearch()}/> }
