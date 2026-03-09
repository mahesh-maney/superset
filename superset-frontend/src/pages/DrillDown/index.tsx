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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import {
  DatasourceType,
  ensureIsArray,
  JsonObject,
  QueryFormData,
} from '@superset-ui/core';
import { css, styled, useTheme } from '@apache-superset/core/theme';
import { GenericDataType } from '@apache-superset/core/common';
import { Button, EmptyState, Loading } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components';
import Table, {
  ColumnsType,
  TableSize,
} from '@superset-ui/core/components/Table';
import BooleanCell from '@superset-ui/core/components/Table/cell-renderers/BooleanCell';
import NullCell from '@superset-ui/core/components/Table/cell-renderers/NullCell';
import TimeCell from '@superset-ui/core/components/Table/cell-renderers/TimeCell';
import { getDatasourceSamples } from 'src/components/Chart/chartAction';
import { getDrillPayload } from 'src/components/Chart/DrillDetail/utils';

const PAGE_SIZE = 50;

const DRILLDOWN_FORMDATA_KEY = 'drilldown_formdata';
const DRILLDOWN_CHARTNAME_KEY = 'drilldown_chartname';
const DRILLDOWN_DASHBOARDID_KEY = 'drilldown_dashboardid';

type DataRow = Record<string, unknown>;

type ResultsPage = {
  total: number;
  data: DataRow[];
  colNames: string[];
  colTypes: GenericDataType[];
};

const PageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  height: 100vh;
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
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: ${({ theme }) => theme.sizeUnit * 4}px
    ${({ theme }) => theme.sizeUnit * 6}px;
  overflow: hidden;
`;

const SubTitle = styled.p`
  margin: 0 0 ${({ theme }) => theme.sizeUnit * 3}px;
  font-size: ${({ theme }) => theme.typography.sizes.s}px;
  color: ${({ theme }) => theme.colors.grayscale.base};
`;

const ClickableRow = css`
  cursor: pointer;
  &:hover td {
    background: #e6f4ff !important;
  }
`;

export default function DrillDown() {
  const { chartId } = useParams<{ chartId: string }>();
  const history = useHistory();
  const theme = useTheme();

  const [pageIndex, setPageIndex] = useState(0);
  const lastPageIndex = useRef(pageIndex);
  const [isLoading, setIsLoading] = useState(false);
  const [responseError, setResponseError] = useState('');
  const [resultsPages, setResultsPages] = useState<Map<number, ResultsPage>>(
    new Map(),
  );

  // Read persisted data from sessionStorage (written by Chart.tsx on click)
  const formData: QueryFormData | null = useMemo(() => {
    try {
      const raw = sessionStorage.getItem(DRILLDOWN_FORMDATA_KEY);
      return raw ? (JSON.parse(raw) as QueryFormData) : null;
    } catch {
      return null;
    }
  }, []);

  const chartName = useMemo(
    () => sessionStorage.getItem(DRILLDOWN_CHARTNAME_KEY) || t('Chart'),
    [],
  );

  const dashboardId = useMemo(() => {
    const raw = sessionStorage.getItem(DRILLDOWN_DASHBOARDID_KEY);
    return raw ? parseInt(raw, 10) : undefined;
  }, []);

  const [datasourceId, datasourceType] = useMemo(() => {
    if (!formData?.datasource) return [null, null];
    return formData.datasource.split('__');
  }, [formData]);

  // Get current page of results from cache
  const resultsPage = useMemo(() => {
    const next = resultsPages.get(pageIndex);
    if (next) {
      lastPageIndex.current = pageIndex;
      return next;
    }
    return resultsPages.get(lastPageIndex.current);
  }, [pageIndex, resultsPages]);

  // Fetch page from API
  useEffect(() => {
    if (
      !formData ||
      !datasourceId ||
      !datasourceType ||
      responseError ||
      isLoading ||
      resultsPages.has(pageIndex)
    ) {
      return;
    }

    setIsLoading(true);
    const jsonPayload = getDrillPayload(formData, []) ?? {};

    getDatasourceSamples(
      datasourceType as DatasourceType,
      Number(datasourceId),
      false,
      jsonPayload,
      PAGE_SIZE,
      pageIndex + 1,
      dashboardId,
    )
      .then(response => {
        setResultsPages(prev =>
          new Map([
            ...prev.entries(),
            [
              pageIndex,
              {
                total: response.total_count,
                data: response.data as DataRow[],
                colNames: ensureIsArray(response.colnames) as string[],
                colTypes: ensureIsArray(
                  response.coltypes,
                ) as GenericDataType[],
              },
            ],
          ]),
        );
        setResponseError('');
      })
      .catch((err: Error) => {
        setResponseError(`${err.name}: ${err.message}`);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [
    formData,
    datasourceId,
    datasourceType,
    isLoading,
    pageIndex,
    responseError,
    resultsPages,
    dashboardId,
  ]);

  const handleRowClick = useCallback(
    (record: DataRow) => {
      // Persist row so RecordDetail can read it even after navigation
      sessionStorage.setItem(
        'drilldown_selected_record',
        JSON.stringify(record),
      );
      sessionStorage.setItem(
        'drilldown_selected_colnames',
        JSON.stringify(resultsPage?.colNames ?? []),
      );
      history.push('/record-detail', {
        record,
        colNames: resultsPage?.colNames ?? [],
        chartName,
        chartId: Number(chartId),
        dashboardId,
      });
    },
    [history, resultsPage, chartName, chartId, dashboardId],
  );

  const mappedColumns: ColumnsType<DataRow> = useMemo(
    () =>
      resultsPage?.colNames.map((col, index) => ({
        key: col,
        dataIndex: col,
        title: col,
        width: 160,
        render: (value: unknown) => {
          if (value === true || value === false) {
            return <BooleanCell value={value} />;
          }
          if (value === null || value === undefined) {
            return <NullCell />;
          }
          if (
            resultsPage?.colTypes[index] === GenericDataType.Temporal &&
            (typeof value === 'number' || value instanceof Date)
          ) {
            return <TimeCell value={value as number | Date} />;
          }
          return String(value);
        },
      })) ?? [],
    [resultsPage?.colNames, resultsPage?.colTypes],
  );

  const tableData: DataRow[] = useMemo(
    () =>
      resultsPage?.data.map((row, idx) =>
        resultsPage.colNames.reduce(
          (acc, col) => ({ ...acc, [col]: row[col] }),
          { key: idx } as DataRow,
        ),
      ) ?? [],
    [resultsPage?.colNames, resultsPage?.data],
  );

  const handleBack = useCallback(() => {
    history.goBack();
  }, [history]);

  const handleReload = useCallback(() => {
    setResponseError('');
    setResultsPages(new Map());
    setPageIndex(0);
  }, []);

  const bootstrapping = !responseError && !resultsPages.size;

  if (!formData) {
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
          <PageTitle>{t('Drill Down')}</PageTitle>
        </PageHeader>
        <PageContent>
          <EmptyState
            image="document.svg"
            title={t('No chart data found')}
            description={t(
              'Please click on a chart from a dashboard to view its records.',
            )}
          />
        </PageContent>
      </PageWrapper>
    );
  }

  let content: React.ReactNode;

  if (responseError) {
    content = (
      <pre
        css={css`
          margin-top: ${theme.sizeUnit * 4}px;
          color: ${theme.colors.error.base};
        `}
      >
        {responseError}
      </pre>
    );
  } else if (bootstrapping) {
    content = <Loading />;
  } else if (resultsPage?.total === 0) {
    content = (
      <EmptyState
        image="document.svg"
        title={t('No rows were returned for this dataset')}
      />
    );
  } else {
    content = (
      <div
        css={css`
          flex: 1;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        `}
      >
        <Table
          data={tableData}
          columns={mappedColumns}
          size={TableSize.Small}
          defaultPageSize={PAGE_SIZE}
          recordCount={resultsPage?.total}
          usePagination
          loading={isLoading}
          onChange={pagination =>
            setPageIndex(pagination.current ? pagination.current - 1 : 0)
          }
          resizable
          /* Pass onRow for row-level click; the antd Table underlying component supports it */
          /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
          {...({
            onRow: (record: DataRow) => ({
              onClick: () => handleRowClick(record),
              style: { cursor: 'pointer' },
              className: 'drilldown-clickable-row',
            }),
          } as object)}
        />
      </div>
    );
  }

  return (
    <PageWrapper>
      <PageHeader>
        <Button
          buttonStyle="tertiary"
          buttonSize="small"
          onClick={handleBack}
          data-test="drilldown-back-btn"
        >
          <Icons.LeftOutlined />
          {t('Back')}
        </Button>
        <PageTitle>
          {t('Records')}: {chartName}
        </PageTitle>
        {!bootstrapping && (
          <Button
            buttonStyle="tertiary"
            buttonSize="small"
            onClick={handleReload}
            css={css`
              margin-left: auto;
            `}
          >
            <Icons.SyncOutlined />
            {t('Reload')}
          </Button>
        )}
      </PageHeader>
      <PageContent>
        {!bootstrapping && resultsPage?.total !== undefined && (
          <SubTitle>
            {t('%s total records — click a row to view details', resultsPage.total)}
          </SubTitle>
        )}
        {content}
      </PageContent>
      <style>{`
        .drilldown-clickable-row:hover td {
          background-color: #e6f4ff !important;
        }
      `}</style>
    </PageWrapper>
  );
}
