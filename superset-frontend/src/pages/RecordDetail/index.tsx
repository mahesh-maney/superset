/**
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */
import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import { SupersetClient } from '@superset-ui/core';
import { css, styled } from '@apache-superset/core/theme';
import { Button, EmptyState, Icons, Loading } from '@superset-ui/core/components';

type DataRow = Record<string, unknown>;

interface LocationState {
  record?: DataRow;
  colNames?: string[];
  chartName?: string;
  chartId?: number;
  dashboardId?: number;
  /** Optional: REST endpoint to fetch enriched detail. The row's primary key
   *  values are appended as query params, or you may supply a full URL. */
  detailApiUrl?: string;
}

const PageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: ${({ theme }) => theme.colors.grayscale.light5};
`;

const PageHeader = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.sizeUnit * 3}px;
  padding: ${({ theme }) => theme.sizeUnit * 4}px
    ${({ theme }) => theme.sizeUnit * 6}px;
  background: ${({ theme }) => theme.colors.grayscale.light5};
  border-bottom: 1px solid ${({ theme }) => theme.colors.grayscale.light2};
  flex-shrink: 0;
`;

const PageTitle = styled.h2`
  margin: 0;
  font-size: ${({ theme }) => theme.typography.sizes.l}px;
  font-weight: ${({ theme }) => theme.typography.weights.bold};
  color: ${({ theme }) => theme.colors.grayscale.dark2};
`;

const PageContent = styled.div`
  padding: ${({ theme }) => theme.sizeUnit * 6}px;
`;

const Section = styled.div`
  margin-bottom: ${({ theme }) => theme.sizeUnit * 6}px;
`;

const SectionTitle = styled.h3`
  font-size: ${({ theme }) => theme.typography.sizes.m}px;
  font-weight: ${({ theme }) => theme.typography.weights.bold};
  color: ${({ theme }) => theme.colors.grayscale.dark1};
  margin: 0 0 ${({ theme }) => theme.sizeUnit * 3}px;
  padding-bottom: ${({ theme }) => theme.sizeUnit * 2}px;
  border-bottom: 2px solid ${({ theme }) => theme.colors.primary.light4};
`;

const KVTable = styled.table`
  width: 100%;
  max-width: 800px;
  border-collapse: collapse;
  background: ${({ theme }) => theme.colors.grayscale.light5};
  border-radius: ${({ theme }) => theme.borderRadius}px;
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
`;

// Use a data attribute to avoid forwarding custom props to the DOM <tr> element
const KVRow = styled.tr<{ 'data-odd': string }>`
  background: ${({ theme, ...rest }) =>
    rest['data-odd'] === 'true'
      ? theme.colors.grayscale.light4
      : theme.colors.grayscale.light5};
`;

const KVKey = styled.td`
  width: 35%;
  padding: ${({ theme }) => theme.sizeUnit * 3}px
    ${({ theme }) => theme.sizeUnit * 4}px;
  font-weight: ${({ theme }) => theme.typography.weights.bold};
  color: ${({ theme }) => theme.colors.grayscale.dark1};
  border-right: 1px solid ${({ theme }) => theme.colors.grayscale.light2};
  vertical-align: top;
  font-size: ${({ theme }) => theme.typography.sizes.s}px;
  word-break: break-word;
`;

const KVValue = styled.td`
  padding: ${({ theme }) => theme.sizeUnit * 3}px
    ${({ theme }) => theme.sizeUnit * 4}px;
  color: ${({ theme }) => theme.colors.grayscale.dark2};
  font-size: ${({ theme }) => theme.typography.sizes.s}px;
  word-break: break-word;
`;

const NullBadge = styled.span`
  color: ${({ theme }) => theme.colors.grayscale.light1};
  font-style: italic;
`;

const ApiErrorBanner = styled.div`
  padding: ${({ theme }) => theme.sizeUnit * 3}px;
  background: ${({ theme }) => theme.colors.warning.light2};
  border: 1px solid ${({ theme }) => theme.colors.warning.base};
  border-radius: ${({ theme }) => theme.borderRadius}px;
  margin-bottom: ${({ theme }) => theme.sizeUnit * 4}px;
  font-size: ${({ theme }) => theme.typography.sizes.s}px;
  color: ${({ theme }) => theme.colors.grayscale.dark2};
`;

function renderValue(value: unknown): ReactNode {
  if (value === null || value === undefined) {
    return <NullBadge>{t('null')}</NullBadge>;
  }
  if (typeof value === 'boolean') {
    return String(value);
  }
  if (typeof value === 'object') {
    return (
      <pre
        css={css`
          margin: 0;
          white-space: pre-wrap;
          font-size: inherit;
        `}
      >
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  }
  return String(value);
}

function KeyValueTable({
  data,
  title,
}: {
  data: DataRow;
  title: string;
}) {
  const entries = Object.entries(data).filter(([key]) => key !== 'key');

  if (!entries.length) {
    return null;
  }

  return (
    <Section>
      {title && <SectionTitle>{title}</SectionTitle>}
      <KVTable>
        <tbody>
          {entries.map(([key, value], idx) => (
            <KVRow key={key} data-odd={String(idx % 2 === 0)}>
              <KVKey>{key}</KVKey>
              <KVValue>{renderValue(value)}</KVValue>
            </KVRow>
          ))}
        </tbody>
      </KVTable>
    </Section>
  );
}

export default function RecordDetail() {
  const history = useHistory();
  const location = useLocation<LocationState>();

  const state = location.state ?? {};

  // Primary: read from location state; fallback to sessionStorage
  const record: DataRow | null = useMemo(() => {
    if (state.record) return state.record;
    try {
      const raw = sessionStorage.getItem('drilldown_selected_record');
      return raw ? (JSON.parse(raw) as DataRow) : null;
    } catch {
      return null;
    }
  }, [state.record]);

  const chartName = state.chartName || t('Chart');
  const detailApiUrl = state.detailApiUrl;

  const [apiData, setApiData] = useState<DataRow | null>(null);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  // Fetch enriched data from optional external API
  useEffect(() => {
    if (!detailApiUrl) return;

    setApiLoading(true);
    setApiError('');

    SupersetClient.get({ url: detailApiUrl })
      .then(({ json }) => {
        if (json && typeof json === 'object' && !Array.isArray(json)) {
          setApiData(json as DataRow);
        } else if (Array.isArray(json) && json.length > 0) {
          setApiData(json[0] as DataRow);
        } else {
          setApiError(t('API returned an unexpected format'));
        }
      })
      .catch((err: Error) => {
        setApiError(`${t('Failed to fetch additional details')}: ${err.message}`);
      })
      .finally(() => {
        setApiLoading(false);
      });
  }, [detailApiUrl]);

  const handleBack = useCallback(() => {
    history.goBack();
  }, [history]);

  if (!record) {
    return (
      <PageWrapper>
        <PageHeader>
          <Button
            buttonStyle="tertiary"
            buttonSize="small"
            onClick={handleBack}
          >
            <Icons.LeftOutlined />
            {t('Back')}
          </Button>
          <PageTitle>{t('Record Detail')}</PageTitle>
        </PageHeader>
        <PageContent>
          <EmptyState
            image="document.svg"
            title={t('No record data found')}
            description={t(
              'Please select a row from the records table to view its details.',
            )}
          />
        </PageContent>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <PageHeader>
        <Button
          buttonStyle="tertiary"
          buttonSize="small"
          onClick={handleBack}
          data-test="record-detail-back-btn"
        >
          <Icons.LeftOutlined />
          {t('Back')}
        </Button>
        <PageTitle>
          {t('Record Detail')}: {chartName}
        </PageTitle>
      </PageHeader>

      <PageContent>
        {/* Core record fields from the drill-down table */}
        <KeyValueTable data={record} title={t('Record Fields')} />

        {/* Enriched data section (optional API) */}
        {detailApiUrl && (
          <Section>
            <SectionTitle>{t('Additional Details')}</SectionTitle>
            {apiLoading && <Loading />}
            {apiError && <ApiErrorBanner>{apiError}</ApiErrorBanner>}
            {!apiLoading && !apiError && apiData && (
              <KeyValueTable data={apiData} title="" />
            )}
          </Section>
        )}
      </PageContent>
    </PageWrapper>
  );
}
