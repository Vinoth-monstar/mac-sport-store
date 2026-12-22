import { z } from 'zod'
export const categories=['T-Shirts','Trackpants','Shorts','Sets','Accessories'] as const
export const sizes=['S','M','L','XL','XXL','One size'] as const
export const loginInput=z.object({email:z.email('Enter a valid email address.').max(254),password:z.string().min(8,'Use at least 8 characters.').max(128)})
export const signupInput=loginInput.extend({name:z.string().trim().min(2,'Enter your full name.').max(80)})
export const emailInput=z.object({email:z.email('Enter a valid email address.').max(254)})
export const passwordInput=z.object({password:z.string().min(8,'Use at least 8 characters.').max(128),confirm:z.string()}).refine(v=>v.password===v.confirm,{message:'Passwords must match.',path:['confirm']})
export const deliveryInput=z.object({name:z.string().trim().min(2,'Enter your full name.').max(80),phone:z.string().trim().regex(/^[6-9]\d{9}$/,'Enter a 10-digit Indian mobile number.'),address:z.string().trim().min(8,'Enter a complete street address (at least 8 characters).').max(250),city:z.string().trim().min(2,'Enter your city.').max(80),state:z.string().trim().min(2,'Enter your state.').max(80),postcode:z.string().regex(/^[1-9]\d{5}$/,'Enter a valid 6-digit PIN code.')})
export const cartInput=z.object({variantId:z.string().min(1,'Choose a size.').max(100),quantity:z.number().int().min(1,'Choose at least one item.').max(10,'Maximum 10 per size.')})
export const cartChangeInput=z.object({id:z.string().min(1),quantity:z.number().int().min(0).max(10,'Maximum 10 per size.')})
export const checkoutInput=deliveryInput.extend({orderId:z.uuid(),email:z.union([z.email().max(254),z.literal('')]).default(''),paymentMethod:z.enum(['razorpay','cod']).default('razorpay'),agreed:z.literal(true,{error:'Please accept the shipping and purchase terms.'})})
export const productInput=z.object({id:z.string().min(1),name:z.string().trim().min(3,'Use at least 3 characters.').max(100),description:z.string().trim().min(20,'Add at least 20 characters of product details.').max(2000),price:z.number().int().min(100,'Price must be at least ₹1.').max(100000000),comparePrice:z.number().int().min(0).max(100000000),active:z.boolean(),stock:z.array(z.object({id:z.string().min(1),stock:z.number().int().min(0,'Stock cannot be negative.').max(100000)})).min(1)}).refine(v=>v.comparePrice===0||v.comparePrice>=v.price,{message:'Original price must be zero or at least the selling price.',path:['comparePrice']})
export const statusInput=z.object({orderId:z.string().min(1),status:z.enum(['processing','shipped','delivered'])})
export type Delivery=z.infer<typeof deliveryInput>
export const shippingFor=(subtotal:number)=>subtotal>=99900?0:6900
