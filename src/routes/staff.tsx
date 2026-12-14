import { createFileRoute } from '@tanstack/react-router'
import { NextStage } from '@/components/next-stage'
export const Route=createFileRoute('/staff')({component:()=> <NextStage title="Store management" description="The staff workspace for products, inventory and orders is planned for the next stage. No customer information is available on this preview page."/>})
