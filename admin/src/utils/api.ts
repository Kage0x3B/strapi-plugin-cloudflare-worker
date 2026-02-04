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

export interface InstancesResponse {
  instances: Instance[];
}
