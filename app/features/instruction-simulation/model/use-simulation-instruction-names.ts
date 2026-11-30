import { type NamedInstruction, resolveNamesFromData } from '@entities/transaction-data';
import { useResolvedInstructionNames } from '@entities/transaction-data/client';
import { toLegacyPublicKey } from '@explorer/parsers/compat';
import type { ParsedTransaction, RawInstruction } from '@explorer/parsers/transaction';
import { useMemo } from 'react';

/**
 * One row per simulated instruction, its program plus whatever names resolve.
 *
 * A message queued for simulation is never RPC-parsed, so every name comes from the raw instruction
 * data: Compute Budget and the built-in discriminator resolvers synchronously, IDL-derived names once
 * the per-program fetch lands. Names resolve here rather than in the card so the card stays props-driven.
 */
export function useSimulationInstructionNames(
    transaction: ParsedTransaction<RawInstruction> | undefined,
): NamedInstruction[] {
    const rows = useMemo(() => transaction?.instructions.map(toNamedInstruction) ?? [], [transaction]);
    return useResolvedInstructionNames(rows);
}

function toNamedInstruction(instruction: RawInstruction): NamedInstruction {
    const programId = toLegacyPublicKey(instruction.programAddress);
    return { ...resolveNamesFromData({ data: instruction.data, programId }), data: instruction.data, programId };
}
