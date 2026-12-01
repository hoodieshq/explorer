import { getBlockTransactionInstructions } from '@entities/block-data/@x/transaction-data';
import { getBase58Encoder, getCompiledTransactionMessageDecoder, type ReadonlyUint8Array } from '@solana/kit';
import type { ParsedInstruction, ParsedTransaction, PartiallyDecodedInstruction } from '@solana/web3.js';
import { SUPPORTED_MEMO_PROGRAM_ADDRESSES } from '@solana-program/memo';

const MEMO_PROGRAM_IDS: ReadonlySet<string> = new Set(SUPPORTED_MEMO_PROGRAM_ADDRESSES);

// What the RPC writes in place of memo data that is not valid UTF-8.
const UNPARSEABLE = '(unparseable)';

const ENTRY_SEPARATOR = '; ';

const COMPILED_MESSAGE_DECODER = getCompiledTransactionMessageDecoder();

/**
 * The memos of a history row, read from the `memo` field of `getSignaturesForAddress`.
 *
 * The RPC writes each memo as `[<byte length>] <text>` and joins them with `; `. The length is in
 * bytes, so a memo that itself contains `; [` is still read whole.
 * @param memo - The field as the RPC returns it; `null` when the transaction has no memo
 */
export function parseSignatureMemo(memo: string | null | undefined): string[] {
    if (!memo) return [];
    const entries = splitByLength(memo) ?? splitBySeparator(memo);
    return entries.filter(entry => entry !== UNPARSEABLE).flatMap(toDisplayText);
}

/**
 * The memos of a transaction, from its top-level Memo instructions. These are the ones the RPC
 * reports in the history row's `memo` field, so the transaction page and the history agree.
 */
export function getTransactionMemos(transaction: ParsedTransaction): string[] {
    return transaction.message.instructions.flatMap(instruction => {
        if (!MEMO_PROGRAM_IDS.has(instruction.programId.toBase58())) return [];
        const text = readMemoText(instruction);
        return text === undefined ? [] : toDisplayText(text);
    });
}

/**
 * The memos of a transaction's wire message, from its top-level Memo instructions: the same set
 * {@link getTransactionMemos} reads, for callers that hold the message bytes instead of a parsed transaction.
 *
 * The history needs it because some RPC providers leave `getSignaturesForAddress`'s `memo` empty for the
 * original Memo program (`Memo1UhkJ…`) while they fill it for the current one.
 * @param messageBytes - A landed transaction's message, whose program ids are all static accounts
 */
export function getCompiledMessageMemos(messageBytes: ReadonlyUint8Array): string[] {
    const message = COMPILED_MESSAGE_DECODER.decode(messageBytes);
    return getBlockTransactionInstructions(message).flatMap(({ data, programAddressIndex }) => {
        const programAddress = message.staticAccounts.at(programAddressIndex);
        if (!programAddress || !MEMO_PROGRAM_IDS.has(programAddress)) return [];
        const text = decodeUtf8(data);
        return text === undefined ? [] : toDisplayText(text);
    });
}

/**
 * Memo text with control characters and bidi overrides removed and the ends trimmed. Empty when
 * nothing printable is left.
 */
export function sanitizeMemo(text: string): string {
    let clean = '';
    for (const char of text) {
        if (!isHidden(char.codePointAt(0) ?? 0)) clean += char;
    }
    return clean.trim();
}

function toDisplayText(text: string): string[] {
    const clean = sanitizeMemo(text);
    return clean ? [clean] : [];
}

function readMemoText(instruction: ParsedInstruction | PartiallyDecodedInstruction): string | undefined {
    if ('parsed' in instruction) {
        return typeof instruction.parsed === 'string' ? instruction.parsed : undefined;
    }
    return decodeUtf8(getBase58Encoder().encode(instruction.data));
}

function decodeUtf8(data: ReadonlyUint8Array): string | undefined {
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(data);
    } catch {
        return undefined;
    }
}

function splitByLength(memo: string): string[] | undefined {
    const entries: string[] = [];
    let rest = memo;
    while (rest) {
        const prefix = readEntryPrefix(rest);
        if (!prefix) return undefined;
        const body = rest.slice(prefix.prefixLength);
        const text = takeUtf8Bytes(body, prefix.byteLength);
        if (text === undefined) return undefined;
        entries.push(text);
        rest = body.slice(text.length);
        if (rest && !rest.startsWith(ENTRY_SEPARATOR)) return undefined;
        rest = rest.slice(ENTRY_SEPARATOR.length);
    }
    return entries;
}

// The fallback for a field whose lengths do not add up, such as an `(unparseable)` entry, whose
// length is that of the raw bytes rather than of the placeholder.
function splitBySeparator(memo: string): string[] {
    const entries: string[] = [];
    for (const piece of memo.split(ENTRY_SEPARATOR)) {
        const prefix = readEntryPrefix(piece);
        if (prefix || entries.length === 0) {
            entries.push(prefix ? piece.slice(prefix.prefixLength) : piece);
        } else {
            // No prefix after the separator, so the separator was part of the memo text.
            entries[entries.length - 1] += ENTRY_SEPARATOR + piece;
        }
    }
    return entries;
}

// Reads the `[<byte length>] ` that opens each entry.
function readEntryPrefix(text: string): { byteLength: number; prefixLength: number } | undefined {
    if (!text.startsWith('[')) return undefined;
    const close = text.indexOf('] ');
    const digits = text.slice(1, close);
    if (close < 2 || ![...digits].every(char => char >= '0' && char <= '9')) return undefined;
    return { byteLength: Number(digits), prefixLength: close + 2 };
}

// The leading characters of `text` that make up exactly `byteLength` bytes of UTF-8, or undefined
// when the text is shorter or the count falls inside a character.
function takeUtf8Bytes(text: string, byteLength: number): string | undefined {
    let bytes = 0;
    let chars = 0;
    for (const char of text) {
        if (bytes === byteLength) break;
        bytes += utf8Length(char.codePointAt(0) ?? 0);
        chars += char.length;
    }
    return bytes === byteLength ? text.slice(0, chars) : undefined;
}

function utf8Length(codePoint: number): number {
    if (codePoint < 0x80) return 1;
    if (codePoint < 0x800) return 2;
    if (codePoint < 0x10000) return 3;
    return 4;
}

// C0 and C1 controls other than tab and line breaks, and the bidi overrides and isolates, which
// can make a memo read differently from its bytes.
function isHidden(codePoint: number): boolean {
    if (codePoint === 0x09 || codePoint === 0x0a || codePoint === 0x0d) return false;
    return (
        codePoint < 0x20 ||
        (codePoint >= 0x7f && codePoint <= 0x9f) ||
        (codePoint >= 0x202a && codePoint <= 0x202e) ||
        (codePoint >= 0x2066 && codePoint <= 0x2069)
    );
}
