import { z } from 'zod'

import {
  BINARY_OPERATIONS,
  OPERATIONS,
  UNARY_OPERATIONS,
  type INFIX_OPERATIONS,
} from '../constants/operations'

export const operationSchema = z.enum(OPERATIONS)
export const binaryOperationSchema = z.enum(BINARY_OPERATIONS)
export const unaryOperationSchema = z.enum(UNARY_OPERATIONS)

/** Any operation of `POST /calculations`. */
export type Operation = z.infer<typeof operationSchema>
/** An operation of the API that takes two operands (`12 × 3`, `25% of 150`). */
export type BinaryOperation = z.infer<typeof binaryOperationSchema>
/**
 * A binary operation an operator key selects and the expression shows between its operands
 * (`12 × 3`). Every one but `percentage`, which the `%` key applies to a single operand.
 */
export type InfixOperation = (typeof INFIX_OPERATIONS)[number]
/** An operation applied to a single operand (`√9`). */
export type UnaryOperation = z.infer<typeof unaryOperationSchema>

/** Zod 4 numbers are finite: `NaN` and `±Infinity` are rejected. */
const operandSchema = z.number()

const binaryCalculationSchema = z.object({
  operation: binaryOperationSchema,
  operands: z.tuple([operandSchema, operandSchema]),
})

const unaryCalculationSchema = z.object({
  operation: unaryOperationSchema,
  operands: z.tuple([operandSchema]),
})

/**
 * Body of `POST /calculations`: a known operation with the number of finite operands it takes.
 * Only the shape is validated here; math rules (division by zero...) live on the server.
 */
export const calculationRequestSchema = z.discriminatedUnion('operation', [
  binaryCalculationSchema,
  unaryCalculationSchema,
])

/** `200` body of `POST /calculations`: the request echoed back plus its `result`. */
export const calculationResultSchema = z.discriminatedUnion('operation', [
  binaryCalculationSchema.extend({ result: z.number() }),
  unaryCalculationSchema.extend({ result: z.number() }),
])

export type CalculationRequest = z.infer<typeof calculationRequestSchema>
export type CalculationResult = z.infer<typeof calculationResultSchema>
