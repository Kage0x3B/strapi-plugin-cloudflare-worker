import type { PluginConfig, InstanceConfig } from '../config';

export interface Instance {
  id: number;
  name: string;
  type: 'worker' | 'pages';
  branch?: string;
}

export interface TriggerResult {
  id: string;
  createdOn: string;
}

interface CloudflareWorkerBuildResponse {
  success: boolean;
  errors?: Array<{ message: string }>;
  result?: {
    build_uuid: string;
    created_on: string;
  };
}

interface CloudflarePagesDeployResponse {
  success: boolean;
  errors?: Array<{ message: string }>;
  result?: {
    id: string;
    created_on: string;
  };
}

export interface Strapi {
  config: {
    get: (key: string) => unknown;
  };
}

const service = ({ strapi }: { strapi: Strapi }) => ({
  getConfig(): PluginConfig {
    return strapi.config.get('plugin::cloudflare-build') as PluginConfig;
  },

  getInstances(): Instance[] {
    const config = this.getConfig();
    return config.instances.map((inst: InstanceConfig, idx: number) => ({
      id: idx,
      name: inst.name,
      type: inst.type,
      branch: inst.type === 'worker' ? inst.branch : undefined,
    }));
  },

  async triggerDeployment(instanceId: number): Promise<TriggerResult> {
    const config = this.getConfig();
    const instance = config.instances[instanceId];

    if (!instance) {
      throw new Error('Instance not found');
    }

    if (instance.type === 'worker') {
      return this.triggerWorkerBuild(config, instance);
    } else {
      return this.triggerPagesDeploy(config, instance);
    }
  },

  async triggerWorkerBuild(
    config: PluginConfig,
    instance: InstanceConfig & { type: 'worker' }
  ): Promise<TriggerResult> {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${config.accountId}/builds/triggers/${instance.triggerUuid}/builds`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiToken}`,
        },
        body: JSON.stringify({
          branch: instance.branch,
        }),
      }
    );

    const data = (await response.json()) as CloudflareWorkerBuildResponse;

    if (!data.success || !data.result) {
      throw new Error(data.errors?.[0]?.message || 'Failed to trigger worker build');
    }

    return {
      id: data.result.build_uuid,
      createdOn: data.result.created_on,
    };
  },

  async triggerPagesDeploy(
    config: PluginConfig,
    instance: InstanceConfig & { type: 'pages' }
  ): Promise<TriggerResult> {
    const response = await fetch(instance.deployHookUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiToken}`,
      },
    });

    const data = (await response.json()) as CloudflarePagesDeployResponse;

    if (!data.success || !data.result) {
      throw new Error(data.errors?.[0]?.message || 'Failed to trigger pages deployment');
    }

    return {
      id: data.result.id,
      createdOn: data.result.created_on,
    };
  },
});

export default service;
