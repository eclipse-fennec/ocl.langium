/**
 * OCL evaluator for ocl.langium.
 *
 * This is a thin facade: it keeps the document-level orchestration (walking
 * contexts, building per-constraint results) but delegates the actual
 * expression evaluation to `@emfts/ocl.engine`. The Langium parse AST is
 * translated to the `@emfts/ocl.model` metamodel via {@link OclAstConverter},
 * which the engine then evaluates. This makes ocl.engine the single OCL
 * evaluation backend (no duplicated evaluation semantics here).
 */
import type {
  OclDocument,
  Expression,
  ClassifierContext,
  ContextDeclaration,
} from '../generated/ast.js';
import {
  isClassifierContext,
  isInvariantConstraint,
  isCoclValidation,
  isCoclDerived,
  isCoclReferenceFilter,
} from '../generated/ast.js';
import { splitQualifiedPath } from '../utils.js';
import { OclEngine, OclInvalid } from '@emfts/ocl.engine';
import { OclAstConverter } from '../bridge/OclAstConverter.js';
import { OclEmfBridge } from '../language/ocl-emf-bridge.js';

/** Sentinel for the OCL `invalid` value (the engine's `OclInvalid`). */
export const OCL_INVALID = OclInvalid;

export interface EvalOptions {
  variables?: Record<string, unknown>;
  throwOnError?: boolean;
  extent?: unknown[];           // for allInstances (Feature 2)
  maxDepth?: number;            // default 1000
  timeoutMs?: number;           // default 0 (no limit)
  maxCollectionSize?: number;   // default 1_000_000
  maxClosureIterations?: number; // default 100_000
  maxRegexLength?: number;      // default 1000
  nullHandling?: 'strict' | 'lenient';
}

export interface ConstraintEvalResult {
  name: string | undefined;
  satisfied: boolean;
  expression: Expression;
  contextType: string;
  error?: string;
}

export interface OclEvaluationResult {
  valid: boolean;
  results: ConstraintEvalResult[];
}

export interface OclOperation {
  name: string;
  ownerType: string;
  parameters: { name: string; type: string }[];
  execute: (self: unknown, args: unknown[]) => unknown;
}

export interface OclOperationProvider {
  getOperations(): OclOperation[];
}

export class OclEvaluator {
  private readonly converter: OclAstConverter;

  /**
   * @param bridge optional EMF bridge used by the AST converter to resolve
   * classifiers/features when a metamodel is registered. Without one,
   * evaluation is schema-less (feature access by name on plain objects).
   */
  constructor(bridge?: OclEmfBridge) {
    this.converter = new OclAstConverter(bridge ?? new OclEmfBridge());
  }

  // --- Custom operation registration (kept for API compatibility) ----------
  // NOTE: custom operations are not yet wired into the ocl.engine backend.
  private readonly customOperations = new Map<string, OclOperation[]>();

  registerProvider(provider: OclOperationProvider): void {
    for (const op of provider.getOperations()) {
      this.registerOperation(op);
    }
  }

  registerOperation(op: OclOperation): void {
    const key = `${op.ownerType}::${op.name}`;
    const existing = this.customOperations.get(key);
    if (existing) {
      existing.push(op);
    } else {
      this.customOperations.set(key, [op]);
    }
  }

  // --- Document orchestration ----------------------------------------------

  evaluate(document: OclDocument, context: unknown, options?: EvalOptions): OclEvaluationResult {
    const results: ConstraintEvalResult[] = [];
    for (const ctx of document.contexts) {
      results.push(...this.evaluateContext(ctx, context, options));
    }
    return {
      valid: results.every(r => r.satisfied),
      results,
    };
  }

  evaluateContext(ctx: ContextDeclaration, context: unknown, options?: EvalOptions): ConstraintEvalResult[] {
    if (isClassifierContext(ctx)) {
      return this.evaluateClassifierContext(ctx, context, options);
    }
    if (isCoclValidation(ctx) || isCoclDerived(ctx) || isCoclReferenceFilter(ctx)) {
      const { type, member } = splitQualifiedPath(ctx.path);
      return this.evaluateSingleConstraint(member, ctx.expression, type, context, options);
    }
    return [];
  }

  private evaluateClassifierContext(ctx: ClassifierContext, context: unknown, options?: EvalOptions): ConstraintEvalResult[] {
    const results: ConstraintEvalResult[] = [];
    for (const constraint of ctx.constraints) {
      if (isInvariantConstraint(constraint)) {
        results.push(...this.evaluateSingleConstraint(
          constraint.name, constraint.expression, ctx.type, context, options,
        ));
      }
    }
    return results;
  }

  private evaluateSingleConstraint(
    name: string | undefined,
    expression: Expression,
    contextType: string,
    context: unknown,
    options?: EvalOptions,
  ): ConstraintEvalResult[] {
    try {
      const value = this.evaluateExpression(expression, context, options);
      return [{ name, satisfied: value === true, expression, contextType }];
    } catch (e) {
      if (options?.throwOnError) throw e;
      return [{
        name,
        satisfied: false,
        expression,
        contextType,
        error: e instanceof Error ? e.message : String(e),
      }];
    }
  }

  // --- Expression evaluation (delegated to ocl.engine) ---------------------

  evaluateExpression(expr: Expression, context: unknown, options?: EvalOptions): unknown {
    const oclExpr = this.converter.convertExpression(expr);
    const engine = new OclEngine({
      maxDepth: options?.maxDepth,
      timeoutMs: options?.timeoutMs,
    });
    const result = engine.evaluate(oclExpr, {
      self: context,
      variables: options?.variables ? new Map(Object.entries(options.variables)) : undefined,
      extent: options?.extent as never,
    });
    return result.value;
  }
}
