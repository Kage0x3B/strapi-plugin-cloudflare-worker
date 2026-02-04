import { useState, useEffect } from 'react';
import {
  Main,
  Box,
  Typography,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  Flex,
  Loader,
  Alert,
  Dialog,
} from '@strapi/design-system';
import { useFetchClient } from '@strapi/strapi/admin';
import { useIntl } from 'react-intl';

import { getTranslation } from '../utils/getTranslation';
import { PLUGIN_ID } from '../pluginId';
import type { Instance, TriggerResult, InstancesResponse } from '../utils/api';

const HomePage = () => {
  const { formatMessage } = useIntl();
  const { get, post } = useFetchClient();

  const [instances, setInstances] = useState<Instance[]>([]);
  const [loading, setLoading] = useState(true);
  const [deploying, setDeploying] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmInstance, setConfirmInstance] = useState<Instance | null>(null);

  useEffect(() => {
    const fetchInstances = async () => {
      try {
        const { data } = await get<InstancesResponse>(`/${PLUGIN_ID}`);
        setInstances(data.instances);
      } catch (err) {
        setError(formatMessage({ id: getTranslation('alert.error') }));
      } finally {
        setLoading(false);
      }
    };

    fetchInstances();
  }, [get, formatMessage]);

  const handleTrigger = async (instance: Instance) => {
    setConfirmInstance(null);
    setDeploying(instance.id);
    setError(null);
    setSuccess(null);

    try {
      await post<TriggerResult>(`/${PLUGIN_ID}/trigger`, { id: instance.id });
      setSuccess(formatMessage({ id: getTranslation('alert.success') }));
    } catch (err) {
      setError(formatMessage({ id: getTranslation('alert.error') }));
    } finally {
      setDeploying(null);
    }
  };

  return (
    <Main>
      <Box padding={8} background="neutral100">
        <Box paddingBottom={4}>
          <Typography variant="alpha">
            {formatMessage({ id: getTranslation('page.title') })}
          </Typography>
          <Typography variant="epsilon" textColor="neutral600">
            {formatMessage({ id: getTranslation('page.subtitle') })}
          </Typography>
        </Box>

        {error && (
          <Box paddingBottom={4}>
            <Alert closeLabel="Close" onClose={() => setError(null)} variant="danger">
              {error}
            </Alert>
          </Box>
        )}

        {success && (
          <Box paddingBottom={4}>
            <Alert closeLabel="Close" onClose={() => setSuccess(null)} variant="success">
              {success}
            </Alert>
          </Box>
        )}

        {loading ? (
          <Flex justifyContent="center" padding={8}>
            <Loader>{formatMessage({ id: getTranslation('loading') })}</Loader>
          </Flex>
        ) : instances.length === 0 ? (
          <Box padding={4} background="neutral0" shadow="filterShadow" hasRadius>
            <Typography variant="omega" textColor="neutral600">
              {formatMessage({ id: getTranslation('no-instances') })}
            </Typography>
          </Box>
        ) : (
          <Box background="neutral0" shadow="filterShadow" hasRadius>
            <Table colCount={4} rowCount={instances.length}>
              <Thead>
                <Tr>
                  <Th>
                    <Typography variant="sigma">
                      {formatMessage({ id: getTranslation('table.name') })}
                    </Typography>
                  </Th>
                  <Th>
                    <Typography variant="sigma">
                      {formatMessage({ id: getTranslation('table.type') })}
                    </Typography>
                  </Th>
                  <Th>
                    <Typography variant="sigma">
                      {formatMessage({ id: getTranslation('table.branch') })}
                    </Typography>
                  </Th>
                  <Th>
                    <Typography variant="sigma">
                      {formatMessage({ id: getTranslation('table.actions') })}
                    </Typography>
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {instances.map((instance) => (
                  <Tr key={instance.id}>
                    <Td>
                      <Typography variant="omega">{instance.name}</Typography>
                    </Td>
                    <Td>
                      <Typography variant="omega">
                        {formatMessage({ id: getTranslation(`type.${instance.type}`) })}
                      </Typography>
                    </Td>
                    <Td>
                      <Typography variant="omega" textColor={instance.branch ? 'neutral800' : 'neutral500'}>
                        {instance.branch || (instance.type === 'worker' ? formatMessage({ id: getTranslation('branch.default') }) : '-')}
                      </Typography>
                    </Td>
                    <Td>
                      <Button
                        variant="secondary"
                        onClick={() => setConfirmInstance(instance)}
                        loading={deploying === instance.id}
                        disabled={deploying !== null}
                      >
                        {formatMessage({ id: getTranslation('button.deploy') })}
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}

        <Dialog.Root open={confirmInstance !== null} onOpenChange={() => setConfirmInstance(null)}>
          <Dialog.Content>
            <Dialog.Header>
              {formatMessage({ id: getTranslation('dialog.title') })}
            </Dialog.Header>
            <Dialog.Body>
              <Typography variant="omega">
                {formatMessage(
                  { id: getTranslation('dialog.body') },
                  { name: confirmInstance?.name }
                )}
              </Typography>
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.Cancel>
                <Button variant="tertiary">
                  {formatMessage({ id: getTranslation('button.cancel') })}
                </Button>
              </Dialog.Cancel>
              <Dialog.Action>
                <Button variant="danger-light" onClick={() => confirmInstance && handleTrigger(confirmInstance)}>
                  {formatMessage({ id: getTranslation('button.confirm') })}
                </Button>
              </Dialog.Action>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Root>
      </Box>
    </Main>
  );
};

export { HomePage };
