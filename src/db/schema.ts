import {
  pgTable,
  uuid,
  varchar,
  boolean,
  integer,
  text,
  jsonb,
  date,
  time,
  timestamp,
  unique,
  index,
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

// ─── USERS / PROFILES ────────────────────────────────────────────────────────

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  fullName: varchar('full_name', { length: 150 }).notNull(),
  institutionalId: varchar('institutional_id', { length: 50 }).unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: varchar('role', { length: 20 }).notNull().default('mahasiswa'),
  // role: 'mahasiswa' | 'dosen' | 'aslab' | 'kaprodi' | 'pembina_lab' | 'admin'
  verificationStatus: varchar('verification_status', { length: 20 }).notNull().default('ACTIVE'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  actorUserId: uuid('actor_user_id').references(() => users.id),
  action: varchar('action', { length: 80 }).notNull(),
  targetType: varchar('target_type', { length: 40 }).notNull(),
  targetId: uuid('target_id'),
  reason: text('reason'),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

// ─── LABORATORIES ─────────────────────────────────────────────────────────────

export const laboratories = pgTable('laboratories', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 150 }).notNull(),
  location: varchar('location', { length: 255 }).notNull(),
  capacity: integer('capacity').notNull(),
  description: text('description'),
  inactiveReason: text('inactive_reason'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const laboratoryFacilities = pgTable('laboratory_facilities', {
  id: uuid('id').defaultRandom().primaryKey(),
  laboratoryId: uuid('laboratory_id')
    .notNull()
    .references(() => laboratories.id, { onDelete: 'cascade' }),
  facilityName: varchar('facility_name', { length: 120 }).notNull(),
  category: varchar('category', { length: 60 }).notNull().default('Lainnya'),
  brandModel: varchar('brand_model', { length: 120 }),
  details: text('details'),
  quantity: integer('quantity'),
  condition: varchar('condition', { length: 30 }).notNull().default('Baik'),
  isBorrowable: boolean('is_borrowable').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => ({
  laboratoryFacilitiesLaboratoryIdx: index('laboratory_facilities_laboratory_idx').on(table.laboratoryId),
}))

export const facilityUnits = pgTable('facility_units', {
  id: uuid('id').defaultRandom().primaryKey(),
  facilityId: uuid('facility_id')
    .notNull()
    .references(() => laboratoryFacilities.id, { onDelete: 'cascade' }),
  unitCode: varchar('unit_code', { length: 100 }).notNull(),
  serialNumber: varchar('serial_number', { length: 150 }).unique(),
  // 'available' | 'borrowed' | 'maintenance' | 'retired'
  status: varchar('status', { length: 20 }).notNull().default('available'),
  // 'baik' | 'rusak_ringan' | 'rusak_berat'
  condition: varchar('condition', { length: 30 }).notNull().default('baik'),
  notes: text('notes'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  facilityUnitCodeUnique: unique('facility_units_facility_unit_code_unique').on(table.facilityId, table.unitCode),
  facilityUnitsFacilityIdx: index('facility_units_facility_idx').on(table.facilityId),
  facilityUnitsAvailabilityIdx: index('facility_units_availability_idx').on(table.facilityId, table.status),
}))

export const laboratoryAssignments = pgTable('laboratory_assignments', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  laboratoryId: uuid('laboratory_id').notNull().references(() => laboratories.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => ({
  userLabUnique: unique('laboratory_assignments_user_lab_unique').on(table.userId, table.laboratoryId),
}))

// ─── BOOKINGS ─────────────────────────────────────────────────────────────────

export const bookings = pgTable('bookings', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id),
  laboratoryId: uuid('laboratory_id')
    .notNull()
    .references(() => laboratories.id),
  bookingType: varchar('booking_type', { length: 20 }).notNull().default('ROOM'),
  // bookingType: 'ROOM' | 'EQUIPMENT'
  // Active overlap enforcement is defined in drizzle/0005_room_equipment_overlap_guard.sql:
  // ROOM/BLOCKED is exclusive; EQUIPMENT may overlap and is checked by facility stock logic.
  includedItems: jsonb('included_items').$type<Array<{
    facilityId?: string
    name: string
    quantity?: number | null
    details?: string | null
  }>>(),
  bookingDate: date('booking_date').notNull(),
  startTime: time('start_time').notNull(),
  endTime: time('end_time').notNull(),
  purpose: text('purpose').notNull(),
  participantCount: integer('participant_count'),
  notes: text('notes'),
  status: varchar('status', { length: 20 }).notNull().default('PENDING'),
  // status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'BLOCKED' | 'IN_USE' | 'COMPLETED'
  keyTakenAt: timestamp('key_taken_at'),
  keyReturnedAt: timestamp('key_returned_at'),
  keyHandledByUserId: uuid('key_handled_by_user_id').references(() => users.id),
  supportingFiles: jsonb('supporting_files').$type<Array<{
    filePath: string
    fileName: string
    fileSize: number
    mimeType: string
  }>>(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  bookingsLabDateStatusIdx: index('bookings_lab_date_status_idx').on(table.laboratoryId, table.bookingDate, table.status),
}))

// ─── BOOKING APPROVAL ACTIONS ─────────────────────────────────────────────────

export const bookingApprovalActions = pgTable('booking_approval_actions', {
  id: uuid('id').defaultRandom().primaryKey(),
  bookingId: uuid('booking_id')
    .notNull()
    .references(() => bookings.id, { onDelete: 'cascade' }),
  approverUserId: uuid('approver_user_id')
    .notNull()
    .references(() => users.id),
  decision: varchar('decision', { length: 20 }).notNull(),
  // decision: 'APPROVED' | 'REJECTED'
  reason: text('reason'),
  decidedAt: timestamp('decided_at').notNull().defaultNow(),
})

// ─── BOOKING STATUS HISTORY ───────────────────────────────────────────────────

export const bookingStatusHistory = pgTable('booking_status_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  bookingId: uuid('booking_id')
    .notNull()
    .references(() => bookings.id, { onDelete: 'cascade' }),
  oldStatus: varchar('old_status', { length: 20 }),
  newStatus: varchar('new_status', { length: 20 }).notNull(),
  changedByUserId: uuid('changed_by_user_id').references(() => users.id),
  reason: text('reason'),
  changedAt: timestamp('changed_at').notNull().defaultNow(),
})

export const bookingFacilityUnits = pgTable('booking_facility_units', {
  id: uuid('id').defaultRandom().primaryKey(),
  bookingId: uuid('booking_id')
    .notNull()
    .references(() => bookings.id, { onDelete: 'cascade' }),
  facilityUnitId: uuid('facility_unit_id')
    .notNull()
    .references(() => facilityUnits.id, { onDelete: 'cascade' }),
  assignedAt: timestamp('assigned_at').notNull().defaultNow(),
  returnedAt: timestamp('returned_at'),
  conditionBefore: varchar('condition_before', { length: 30 }),
  conditionAfter: varchar('condition_after', { length: 30 }),
  returnNotes: text('return_notes'),
  verifiedBy: uuid('verified_by').references(() => users.id),
}, (table) => ({
  bookingUnitUnique: unique('booking_facility_units_booking_unit_unique').on(table.bookingId, table.facilityUnitId),
  bookingFacilityUnitsBookingIdx: index('booking_facility_units_booking_idx').on(table.bookingId),
  bookingFacilityUnitsUnitIdx: index('booking_facility_units_unit_idx').on(table.facilityUnitId),
}))

// ─── NOTIFICATIONS ────────────────────────────────────────────────────────────

export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  message: text('message').notNull(),
  type: varchar('type', { length: 50 }).notNull().default('INFO'),
  // type: 'INFO' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'NEW_BOOKING' | 'NEW_USER' | 'ACCOUNT_APPROVED' | 'ACCOUNT_REJECTED'
  link: varchar('link', { length: 255 }),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

// ─── RELATIONS ────────────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ many }) => ({
  bookings: many(bookings),
  approvalActions: many(bookingApprovalActions),
  notifications: many(notifications),
  laboratoryAssignments: many(laboratoryAssignments),
  passwordResetTokens: many(passwordResetTokens),
}))

export const passwordResetTokensRelations = relations(passwordResetTokens, ({ one }) => ({
  user: one(users, { fields: [passwordResetTokens.userId], references: [users.id] }),
}))

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
}))

export const laboratoriesRelations = relations(laboratories, ({ many }) => ({
  facilities: many(laboratoryFacilities),
  bookings: many(bookings),
  assignments: many(laboratoryAssignments),
  recurringSchedules: many(labRecurringSchedules),
}))

export const laboratoryFacilitiesRelations = relations(laboratoryFacilities, ({ one, many }) => ({
  laboratory: one(laboratories, { fields: [laboratoryFacilities.laboratoryId], references: [laboratories.id] }),
  units: many(facilityUnits),
}))

export const facilityUnitsRelations = relations(facilityUnits, ({ one, many }) => ({
  facility: one(laboratoryFacilities, { fields: [facilityUnits.facilityId], references: [laboratoryFacilities.id] }),
  bookingAllocations: many(bookingFacilityUnits),
}))

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  user: one(users, { fields: [bookings.userId], references: [users.id] }),
  laboratory: one(laboratories, {
    fields: [bookings.laboratoryId],
    references: [laboratories.id],
  }),
  approvalActions: many(bookingApprovalActions),
  statusHistory: many(bookingStatusHistory),
  facilityUnitAllocations: many(bookingFacilityUnits),
}))

export const bookingFacilityUnitsRelations = relations(bookingFacilityUnits, ({ one }) => ({
  booking: one(bookings, { fields: [bookingFacilityUnits.bookingId], references: [bookings.id] }),
  facilityUnit: one(facilityUnits, { fields: [bookingFacilityUnits.facilityUnitId], references: [facilityUnits.id] }),
  verifier: one(users, { fields: [bookingFacilityUnits.verifiedBy], references: [users.id] }),
}))

// ─── RECURRING SCHEDULES ────────────────────────────────────────────────────────

export const labRecurringSchedules = pgTable('lab_recurring_schedules', {
  id: uuid('id').defaultRandom().primaryKey(),
  laboratoryId: uuid('laboratory_id')
    .notNull()
    .references(() => laboratories.id, { onDelete: 'cascade' }),
  dayOfWeek: integer('day_of_week'), // 0=Minggu, 1=Senin, ..., 6=Sabtu; NULL = setiap hari
  startTime: time('start_time').notNull(),
  endTime: time('end_time').notNull(),
  repeatType: varchar('repeat_type', { length: 20 }).notNull().default('WEEKLY'), // 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'SEMESTER'
  endDate: date('end_date'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  createdBy: uuid('created_by').references(() => users.id),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  labRecurringSchedulesLabIdx: index('lab_recurring_schedules_lab_idx').on(table.laboratoryId),
  labRecurringSchedulesActiveIdx: index('lab_recurring_schedules_active_idx').on(table.isActive),
}))

export const laboratoryAssignmentsRelations = relations(laboratoryAssignments, ({ one }) => ({
  user: one(users, { fields: [laboratoryAssignments.userId], references: [users.id] }),
  laboratory: one(laboratories, { fields: [laboratoryAssignments.laboratoryId], references: [laboratories.id] }),
}))

export const labRecurringSchedulesRelations = relations(labRecurringSchedules, ({ one }) => ({
  laboratory: one(laboratories, { fields: [labRecurringSchedules.laboratoryId], references: [laboratories.id] }),
  creator: one(users, { fields: [labRecurringSchedules.createdBy], references: [users.id] }),
}))

// ─── TYPES ───────────────────────────────────────────────────────────────────

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect
export type Laboratory = typeof laboratories.$inferSelect
export type LaboratoryFacility = typeof laboratoryFacilities.$inferSelect
export type FacilityUnit = typeof facilityUnits.$inferSelect
export type LaboratoryAssignment = typeof laboratoryAssignments.$inferSelect
export type Booking = typeof bookings.$inferSelect
export type BookingApprovalAction = typeof bookingApprovalActions.$inferSelect
export type BookingStatusHistory = typeof bookingStatusHistory.$inferSelect
export type BookingFacilityUnit = typeof bookingFacilityUnits.$inferSelect
export type Notification = typeof notifications.$inferSelect
export type NewNotification = typeof notifications.$inferInsert
export type LabRecurringSchedule = typeof labRecurringSchedules.$inferSelect
export type NewLabRecurringSchedule = typeof labRecurringSchedules.$inferInsert
export type RoleCode = 'mahasiswa' | 'dosen' | 'aslab' | 'kaprodi' | 'pembina_lab' | 'admin'
export type VerificationStatus = 'PENDING' | 'ACTIVE' | 'REJECTED'
export type BookingStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'BLOCKED' | 'IN_USE' | 'COMPLETED'
export type RepeatType = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'SEMESTER'
