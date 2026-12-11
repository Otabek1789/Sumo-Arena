import { z } from 'zod';

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const weightClassSchema = z.enum(['MEGA', 'MINI', 'MICRO', 'NANO']);

export const robotBuildSchema = z.object({
  v: z.literal(1),
  weightClass: weightClassSchema,
  chassis: z.string().max(40),
  motor: z.string().max(40),
  motorCount: z.union([z.literal(2), z.literal(4)]),
  wheel: z.string().max(40),
  axleX: z.number().min(-1).max(1),
  blade: z.string().max(40).nullable(),
  battery: z.string().max(40),
  batteryX: z.number().min(-1).max(1),
  controller: z.string().max(40),
  driver: z.string().max(40),
  magnet: z.string().max(40).nullable(),
  magnetCount: z.number().int().min(0).max(6),
  ballastG: z.number().min(0).max(1500),
  ballastX: z.number().min(-1).max(1),
  distanceSensors: z
    .array(
      z.object({
        sku: z.string().max(40),
        x: z.number().min(-200).max(200),
        y: z.number().min(-200).max(200),
        angleDeg: z.number().min(-180).max(180),
      }),
    )
    .max(8),
  lineSensors: z.array(z.object({ x: z.number().min(-200).max(250), y: z.number().min(-200).max(200) })).max(8),
  color: hexColor,
  accent: hexColor,
  sticker: z.string().max(8).nullable(),
});

export type RobotBuildInput = z.infer<typeof robotBuildSchema>;
