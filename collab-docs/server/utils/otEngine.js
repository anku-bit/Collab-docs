/**
 * Operational Transformation Engine
 * ===================================
 * Implements server-side OT for Quill Delta operations.
 *
 * Core idea: when two clients send concurrent operations (op_A from client A,
 * op_B from client B, both based on revision N), we transform them against
 * each other so both clients converge to the same document state.
 *
 *   Client A applies: op_A, then transform(op_B, op_A)
 *   Client B applies: op_B, then transform(op_A, op_B)
 *   Both end up at the same document.
 */

class OTEngine {
  /**
   * Transform op2 against op1 so op2 can be applied after op1.
   * Both ops are Quill Delta arrays: [ {retain/insert/delete, ...} ]
   */
  static transform(op1, op2) {
    try {
      const result = [];
      let i1 = 0, i2 = 0;
      let offset1 = 0, offset2 = 0;

      const ops1 = this._normalize(op1);
      const ops2 = this._normalize(op2);

      while (i2 < ops2.length) {
        const o2 = ops2[i2];

        if (o2.insert !== undefined) {
          // Insert in op2: just push it at the current offset2 position
          result.push({ ...o2 });
          offset2 += typeof o2.insert === 'string' ? o2.insert.length : 1;
          i2++;
        } else if (o2.delete !== undefined) {
          let remaining = o2.delete;
          while (remaining > 0 && i1 < ops1.length) {
            const o1 = ops1[i1];
            if (o1.insert !== undefined) {
              const len = typeof o1.insert === 'string' ? o1.insert.length : 1;
              if (remaining >= len) {
                remaining -= len;
                i1++;
              } else {
                ops1[i1] = { ...o1, insert: o1.insert.slice(remaining) };
                remaining = 0;
              }
            } else if (o1.delete !== undefined) {
              i1++;
            } else if (o1.retain !== undefined) {
              const take = Math.min(remaining, o1.retain);
              result.push({ delete: take });
              o1.retain -= take;
              remaining -= take;
              if (o1.retain === 0) i1++;
            }
          }
          if (remaining > 0) result.push({ delete: remaining });
          i2++;
        } else if (o2.retain !== undefined) {
          let remaining = o2.retain;
          while (remaining > 0 && i1 < ops1.length) {
            const o1 = ops1[i1];
            if (o1.insert !== undefined) {
              const len = typeof o1.insert === 'string' ? o1.insert.length : 1;
              result.push({ retain: len });
              remaining += len; // shift retain forward past the insert
              i1++;
            } else if (o1.delete !== undefined) {
              remaining = Math.max(0, remaining - o1.delete);
              i1++;
            } else if (o1.retain !== undefined) {
              const take = Math.min(remaining, o1.retain);
              result.push({ retain: take, ...(o2.attributes ? { attributes: o2.attributes } : {}) });
              o1.retain -= take;
              remaining -= take;
              if (o1.retain === 0) i1++;
            }
          }
          if (remaining > 0) result.push({ retain: remaining, ...(o2.attributes ? { attributes: o2.attributes } : {}) });
          i2++;
        } else {
          i2++;
        }
      }

      return this._compact(result);
    } catch (e) {
      console.error('OT transform error:', e);
      return op2; // fallback: return op2 unchanged
    }
  }

  /**
   * Apply a Delta op array to a Delta document.
   * Simplified composer — in production use quill-delta library.
   */
  static compose(doc, delta) {
    try {
      // Simple text-level compose for plain ops
      const docOps = this._normalize(doc.ops || doc);
      const deltaOps = this._normalize(delta.ops || delta);

      let resultOps = [];
      let docIdx = 0;
      let docOffset = 0;
      const docTexts = docOps.map(op =>
        op.insert !== undefined ? (typeof op.insert === 'string' ? op.insert : '\uFFFC') : ''
      );
      const fullText = docTexts.join('');
      let text = fullText.split('');

      let pos = 0;
      const actions = [];

      for (const op of deltaOps) {
        if (op.retain !== undefined) {
          pos += op.retain;
        } else if (op.insert !== undefined) {
          const chars = typeof op.insert === 'string' ? op.insert.split('') : ['\uFFFC'];
          text.splice(pos, 0, ...chars);
          pos += chars.length;
        } else if (op.delete !== undefined) {
          text.splice(pos, op.delete);
        }
      }

      return { ops: [{ insert: text.join('') }] };
    } catch (e) {
      console.error('OT compose error:', e);
      return doc;
    }
  }

  /** Normalize op: ensure it's an array of op objects */
  static _normalize(ops) {
    if (!Array.isArray(ops)) return [];
    return ops.map(op => ({ ...op })); // deep-ish copy
  }

  /** Merge consecutive identical ops */
  static _compact(ops) {
    const result = [];
    for (const op of ops) {
      const last = result[result.length - 1];
      if (last) {
        if (last.retain !== undefined && op.retain !== undefined && !op.attributes && !last.attributes) {
          last.retain += op.retain;
          continue;
        }
        if (last.delete !== undefined && op.delete !== undefined) {
          last.delete += op.delete;
          continue;
        }
        if (last.insert !== undefined && op.insert !== undefined && typeof last.insert === 'string' && typeof op.insert === 'string' && !op.attributes && !last.attributes) {
          last.insert += op.insert;
          continue;
        }
      }
      result.push({ ...op });
    }
    return result.filter(op => (op.retain !== 0 && op.delete !== 0) || op.insert !== undefined);
  }
}

module.exports = OTEngine;
