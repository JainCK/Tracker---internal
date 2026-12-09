import { z } from "zod";
import { normalizePhoneToE164 } from "@/lib/phone";
import { CHANNEL_OUTCOMES } from "@/lib/touchpoints";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const setPasswordSchema = z
  .object({
    password: z
      .string()
      .min(12, "Password must be at least 12 characters")
      .max(128, "Password is too long"),
    confirm: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  });

export const inviteUserSchema = z
  .object({
    email: z.string().trim().email("Enter a valid email address"),
    fullName: z
      .string()
      .trim()
      .min(1, "Full name is required")
      .max(200, "Full name must be 200 characters or less"),
    role: z.enum(["admin", "user"]),
    mode: z.enum(["invite", "temp_password"]),
    tempPassword: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "temp_password") {
      if (!data.tempPassword || data.tempPassword.length < 12) {
        ctx.addIssue({
          code: "custom",
          message: "Temporary password must be at least 12 characters",
          path: ["tempPassword"],
        });
      }
    }
  });

export const setRoleSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
  role: z.enum(["admin", "user"]),
});

export const setActiveSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
  isActive: z.boolean(),
});

export const optionCategorySchema = z.enum([
  "lead_status",
  "call_stage",
  "whatsapp_status",
  "industry",
]);

export const optionBehaviorSchema = z.enum(["cold", "warm", "closed"]);

export const optionCreateSchema = z.object({
  category: optionCategorySchema,
  label: z
    .string()
    .trim()
    .min(1, "Label is required")
    .max(100, "Label must be 100 characters or less"),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code")
    .nullable()
    .optional(),
  behavior: optionBehaviorSchema.nullable().optional(),
});

export const optionUpdateSchema = z.object({
  id: z.string().uuid("Invalid option ID"),
  label: z
    .string()
    .trim()
    .min(1, "Label is required")
    .max(100, "Label must be 100 characters or less")
    .optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code")
    .nullable()
    .optional(),
  behavior: optionBehaviorSchema.nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  isActive: z.boolean().optional(),
});

export const appSettingsSchema = z.object({
  coldGapDays: z.coerce
    .number()
    .int()
    .min(1, "Minimum 1 day")
    .max(30, "Maximum 30 days"),
  coldMaxAttempts: z.coerce
    .number()
    .int()
    .min(1, "Minimum 1 attempt")
    .max(10, "Maximum 10 attempts"),
});

export const leadDetailsSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(1, "Business name is required")
    .max(200, "Business name must be 200 characters or less"),
  contactName: z
    .string()
    .trim()
    .min(1, "Contact name is required")
    .max(200, "Contact name must be 200 characters or less"),
  contactRole: z.string().trim().max(100).optional(),
  phoneE164: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || normalizePhoneToE164(v) !== null,
      "Enter a valid phone number (e.g. 9876543210 or +919876543210)"
    )
    .transform((v) => (v === "" ? "" : (normalizePhoneToE164(v) ?? v))),
  email: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || z.string().email().safeParse(v).success,
      "Enter a valid email address"
    )
    .transform((v) => v.toLowerCase()),
  city: z.string().trim().max(200).optional(),
  industryId: z.string().uuid().nullable(),
  industryOther: z.string().trim().max(200).optional(),
  statusId: z.string().uuid().nullable(),
  callStageId: z.string().uuid().nullable(),
  whatsappStatusId: z.string().uuid().nullable(),
  assignedTo: z.string().uuid().nullable(),
  nextFollowupDate: z.string().nullable(),
  nextFollowupChannel: z
    .enum(["call", "email", "whatsapp", "meeting"])
    .nullable(),
});

export const addLeadSchema = z
  .object({
    businessId: z.string().uuid().nullable(),
    businessName: z.string().trim().max(200),
    city: z.string().trim().max(200).optional(),
    website: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || /^https?:\/\/.+/i.test(v),
        "Website must start with http:// or https://"
      )
      .optional(),
    industryId: z.string().uuid().nullable(),
    industryOther: z.string().trim().max(200).optional(),
    contactId: z.string().uuid().nullable(),
    contactName: z.string().trim().max(200),
    contactRole: z.string().trim().max(100).optional(),
    phone: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || normalizePhoneToE164(v) !== null,
        "Enter a valid phone number (default country India +91)"
      ),
    email: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || z.string().email().safeParse(v).success,
        "Enter a valid email address"
      ),
    statusId: z.string().uuid().nullable(),
    assignedTo: z.string().uuid().nullable(),
    nextFollowupDate: z.string().nullable(),
    nextFollowupChannel: z
      .enum(["call", "email", "whatsapp", "meeting"])
      .nullable(),
  })
  .superRefine((data, ctx) => {
    if (!data.businessId && data.businessName.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Business name is required",
        path: ["businessName"],
      });
    }
    if (!data.contactId && data.contactName.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Contact name is required",
        path: ["contactName"],
      });
    }
  });

export const logTouchpointSchema = z
  .object({
    leadId: z.string().uuid("Invalid lead ID"),
    channel: z.enum(["call", "email", "whatsapp", "meeting"]),
    outcome: z.enum([
      "connected",
      "no_answer",
      "busy",
      "callback_requested",
      "not_interested",
      "wrong_number",
      "sent",
      "delivered",
      "replied",
      "no_response",
      "bounced",
    ]),
    note: z
      .string()
      .trim()
      .max(5000, "Note must be 5000 characters or less")
      .optional(),
    nextDate: z.string().nullable(),
    nextChannel: z.enum(["call", "email", "whatsapp", "meeting"]).nullable(),
    statusId: z.string().uuid().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    const allowed = CHANNEL_OUTCOMES[data.channel];
    if (!allowed.includes(data.outcome)) {
      ctx.addIssue({
        code: "custom",
        message: "Selected outcome is not valid for this channel",
        path: ["outcome"],
      });
    }
  });

export const leadNoteSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Note cannot be empty")
    .max(5000, "Note must be 5000 characters or less"),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z
    .string()
    .url("Invalid push endpoint")
    .refine((v) => v.startsWith("https://"), "Push endpoint must use HTTPS"),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export const pushSendTaskSchema = z.object({
  taskId: z.string().uuid("Invalid task ID"),
});

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(200, "Title must be 200 characters or less"),
  description: z
    .string()
    .trim()
    .max(5000, "Description must be 5000 characters or less")
    .optional(),
  assignedTo: z.string().uuid("Select an assignee"),
  dueDate: z.string().nullable(),
  priority: z.coerce.number().int().min(1).max(3),
  leadId: z.string().uuid().nullable(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export type LoginInput = z.infer<typeof loginSchema>;
export type InviteUserInput = z.infer<typeof inviteUserSchema>;
export type AppSettingsInput = z.infer<typeof appSettingsSchema>;
export type LeadDetailsInput = z.infer<typeof leadDetailsSchema>;
export type AddLeadInput = z.infer<typeof addLeadSchema>;
export type LogTouchpointInput = z.infer<typeof logTouchpointSchema>;
export type LeadNoteInput = z.infer<typeof leadNoteSchema>;
