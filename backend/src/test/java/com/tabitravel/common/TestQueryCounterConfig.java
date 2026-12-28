package com.tabitravel.common;

import net.ttddyy.dsproxy.ExecutionInfo;
import net.ttddyy.dsproxy.QueryInfo;
import net.ttddyy.dsproxy.listener.QueryExecutionListener;
import net.ttddyy.dsproxy.support.ProxyDataSourceBuilder;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

import javax.sql.DataSource;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

@TestConfiguration
public class TestQueryCounterConfig {

    @Bean
    public SqlQueryCounter sqlQueryCounter() {
        return new SqlQueryCounter();
    }

    @Bean
    public static BeanPostProcessor dataSourceProxyPostProcessor(SqlQueryCounter counter) {
        return new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String beanName) throws BeansException {
                if (bean instanceof DataSource dataSource) {
                    return ProxyDataSourceBuilder.create(dataSource)
                            .name("tabitravel-test-ds")
                            .listener(counter)
                            .build();
                }
                return bean;
            }
        };
    }

    public static class SqlQueryCounter implements QueryExecutionListener {

        private final AtomicInteger selectCount = new AtomicInteger();
        private final AtomicInteger totalCount = new AtomicInteger();
        private final List<String> queries = Collections.synchronizedList(new ArrayList<>());

        @Override
        public void beforeQuery(ExecutionInfo execInfo, List<QueryInfo> queryInfoList) {
        }

        @Override
        public void afterQuery(ExecutionInfo execInfo, List<QueryInfo> queryInfoList) {
            for (QueryInfo qi : queryInfoList) {
                String sql = qi.getQuery();
                totalCount.incrementAndGet();
                queries.add(sql);
                if (sql != null && sql.trim().toUpperCase(Locale.ROOT).startsWith("SELECT")) {
                    selectCount.incrementAndGet();
                }
            }
        }

        public void reset() {
            selectCount.set(0);
            totalCount.set(0);
            queries.clear();
        }

        public int getSelectCount() {
            return selectCount.get();
        }

        public int getTotalCount() {
            return totalCount.get();
        }

        public List<String> getQueries() {
            return List.copyOf(queries);
        }
    }
}
