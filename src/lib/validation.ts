import { z } from "zod";
export const nameSchema = z.string().min(20).max(60);
export const addressSchema = z.string().max(400);
export const emailSchema = z.string().email();
export const passwordSchema = z.string().min(8).max(16)
  .regex(/[A-Z]/, "must include at least one uppercase")
  .regex(/[^A-Za-z0-9]/, "must include at least one special character");
export const signupSchema = z.object({ name:nameSchema, email:emailSchema, address:addressSchema, password:passwordSchema });
export const createUserSchema = z.object({ name:nameSchema, email:emailSchema, address:addressSchema, password:passwordSchema, role:z.enum(["ADMIN","USER","OWNER"]) });
