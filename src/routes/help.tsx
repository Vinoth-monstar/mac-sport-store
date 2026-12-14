import { createFileRoute } from '@tanstack/react-router'
import { NextStage } from '@/components/next-stage'
export const Route=createFileRoute('/help')({component:()=> <NextStage title="Here to help you move." description="The shipping, returns, size and purchase guides are being prepared. Please confirm sizing and policies with MAC Sport before placing an order."/>})
