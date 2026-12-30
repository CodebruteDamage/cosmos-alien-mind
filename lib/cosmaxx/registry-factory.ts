import { CosmaxxEngineRegistry, type EngineLifecycleAuthorization } from "./engine-registry";
import { NeonCosmaxxRegistryStore } from "./neon-registry-store";

/**
 * Creates and restores the canonical registry using the existing Neon state
 * and audit tables. Callers must await this factory before using the registry.
 */
export async function createPersistentCosmaxxEngineRegistry(
  authorization: EngineLifecycleAuthorization,
): Promise<CosmaxxEngineRegistry> {
  const registry = new CosmaxxEngineRegistry(authorization, new NeonCosmaxxRegistryStore());
  await registry.initialize();
  return registry;
}
