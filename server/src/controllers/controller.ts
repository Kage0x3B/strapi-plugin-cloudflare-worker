export interface Strapi {
  plugin: (name: string) => {
    service: (name: string) => {
      getInstances: () => Array<{ id: number; name: string; type: 'worker' | 'pages'; branch?: string }>;
      triggerDeployment: (id: number) => Promise<{ id: string; createdOn: string }>;
    };
  };
}

export interface Context {
  body: unknown;
  request: { body: unknown };
  badRequest: (message: string) => void;
}

const controller = ({ strapi }: { strapi: Strapi }) => ({
  async index(ctx: Context) {
    const instances = strapi.plugin('cloudflare-deploy').service('service').getInstances();
    ctx.body = { instances };
  },

  async trigger(ctx: Context) {
    const { id } = ctx.request.body as { id: number };

    if (typeof id !== 'number') {
      return ctx.badRequest('Instance id is required');
    }

    try {
      const result = await strapi.plugin('cloudflare-deploy').service('service').triggerDeployment(id);
      ctx.body = result;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to trigger deployment';
      return ctx.badRequest(message);
    }
  },
});

export default controller;
