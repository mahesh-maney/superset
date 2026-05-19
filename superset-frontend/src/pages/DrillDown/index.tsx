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
import { useCallback, useMemo } from 'react';
import { useHistory } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import { QueryFormData } from '@superset-ui/core';
import { styled } from '@apache-superset/core/theme';
import { Button, EmptyState, Icons } from '@superset-ui/core/components';
import DrillDetailPane from 'src/components/Chart/DrillDetail/DrillDetailPane';

const DRILLDOWN_FORMDATA_KEY = 'drilldown_formdata';
const DRILLDOWN_CHARTNAME_KEY = 'drilldown_chartname';

const PageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: ${({ theme }) => theme.colorBgLayout};
`;

const PageHeader = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.sizeUnit * 3}px;
  padding: ${({ theme }) => theme.sizeUnit * 4}px
    ${({ theme }) => theme.sizeUnit * 6}px;
  background: ${({ theme }) => theme.colorBgContainer};
  border-bottom: 1px solid ${({ theme }) => theme.colorBorderSecondary};
  flex-shrink: 0;
`;

const PageTitle = styled.h2`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizeLG}px;
  font-weight: ${({ theme }) => theme.fontWeightStrong};
  color: ${({ theme }) => theme.colorText};
`;

const PageContent = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: ${({ theme }) => theme.sizeUnit * 4}px
    ${({ theme }) => theme.sizeUnit * 6}px;
  overflow: hidden;
`;

export default function DrillDown() {
  const history = useHistory();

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

  const handleBack = useCallback(() => {
    history.goBack();
  }, [history]);

  if (!formData) {
    return (
      <PageWrapper>
        <PageHeader>
          <Button
            buttonStyle="tertiary"
            buttonSize="small"
            onClick={handleBack}
          >
            <Icons.CaretLeftOutlined />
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

  return (
    <PageWrapper>
      <PageHeader>
        <Button
          buttonStyle="tertiary"
          buttonSize="small"
          onClick={handleBack}
          data-test="drilldown-back-btn"
        >
          <Icons.CaretLeftOutlined />
          {t('Back')}
        </Button>
        <PageTitle>
          {t('Records')}: {chartName}
        </PageTitle>
      </PageHeader>
      <PageContent>
        <DrillDetailPane formData={formData} initialFilters={[]} />
      </PageContent>
    </PageWrapper>
  );
}
