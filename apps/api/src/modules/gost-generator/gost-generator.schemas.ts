import { z } from "zod";

export const gostGeneratorMetadataSchema = z.object({
  reportTitle: z.string().min(3),
  workType: z.string().min(2),
  subjectName: z.string().min(2),
  studentFullName: z.string().min(3),
  groupName: z.string().min(2),
  teacherFullName: z.string().min(3),
  organization: z.string().min(3),
  department: z.string().min(3),
  city: z.string().min(2),
  year: z.string().min(4).max(4),
  additionalInstructions: z.string().optional().default("")
});

export const gostGeneratorSectionSchema = z.object({
  id: z.string().min(2),
  title: z.string().min(2),
  content: z.string().min(1),
  required: z.boolean().default(true)
});

export const gostGeneratorDraftSchema = z.object({
  draftId: z.string().uuid(),
  metadata: gostGeneratorMetadataSchema,
  sections: z.array(gostGeneratorSectionSchema).min(1),
  references: z.array(z.string().min(2)).default([])
});
