<?php

namespace Espo\Custom\Controllers;

use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\ORM\EntityManager;
use PDO;
use Throwable;

class DuplicatesReport
{
    public function __construct(private EntityManager $entityManager)
    {
    }

    public function getActionRead(Request $request, Response $response): array
    {
        $warnings = [];

        try {
            $pdo = $this->entityManager->getPDO();

            $sections = [
                'email' => [
                    'Lead' => $this->safe(function () use ($pdo) {
                        return $this->buildGroups($this->fetchEmailRows($pdo, 'lead', 'Lead'));
                    }, $warnings, 'Lead email'),
                    'Account' => $this->safe(function () use ($pdo) {
                        return $this->buildGroups($this->fetchEmailRows($pdo, 'account', 'Account'));
                    }, $warnings, 'Account email'),
                ],
                'website' => [
                    'Lead' => $this->safe(function () use ($pdo) {
                        return $this->buildGroups($this->fetchDirectRows($pdo, 'lead', 'Lead', 'website', ['website']));
                    }, $warnings, 'Lead website'),
                    'Account' => $this->safe(function () use ($pdo) {
                        return $this->buildGroups($this->fetchDirectRows($pdo, 'account', 'Account', 'website', ['website']));
                    }, $warnings, 'Account website'),
                ],
                'address' => [
                    'Lead' => $this->safe(function () use ($pdo) {
                        return $this->buildGroups($this->fetchDirectRows($pdo, 'lead', 'Lead', 'address', ['address_street', 'address_city', 'address_state', 'address_postal_code', 'address_country']));
                    }, $warnings, 'Lead address'),
                    'Account' => $this->safe(function () use ($pdo) {
                        return $this->buildGroups($this->fetchDirectRows($pdo, 'account', 'Account', 'address', ['billing_address_street', 'billing_address_city', 'billing_address_state', 'billing_address_postal_code', 'billing_address_country']));
                    }, $warnings, 'Account billing address'),
                ],
            ];

            return [
                'generatedAt' => gmdate('c'),
                'summary' => [
                    'Lead' => [
                        'email' => $this->buildSummary($sections['email']['Lead']),
                        'website' => $this->buildSummary($sections['website']['Lead']),
                        'address' => $this->buildSummary($sections['address']['Lead']),
                    ],
                    'Account' => [
                        'email' => $this->buildSummary($sections['email']['Account']),
                        'website' => $this->buildSummary($sections['website']['Account']),
                        'address' => $this->buildSummary($sections['address']['Account']),
                    ],
                ],
                'sections' => $sections,
                'meta' => [
                    'notes' => [
                        'Address duplicates use Lead address and Account billing address.',
                        'Website normalization strips protocol, leading www and trailing slash.',
                        'Email duplicates use normalized lowercase values from linked email-address records.',
                    ],
                    'warnings' => $warnings,
                ],
            ];
        } catch (Throwable $e) {
            return [
                'generatedAt' => gmdate('c'),
                'summary' => [
                    'Lead' => [
                        'email' => $this->buildSummary([]),
                        'website' => $this->buildSummary([]),
                        'address' => $this->buildSummary([]),
                    ],
                    'Account' => [
                        'email' => $this->buildSummary([]),
                        'website' => $this->buildSummary([]),
                        'address' => $this->buildSummary([]),
                    ],
                ],
                'sections' => [
                    'email' => ['Lead' => [], 'Account' => []],
                    'website' => ['Lead' => [], 'Account' => []],
                    'address' => ['Lead' => [], 'Account' => []],
                ],
                'meta' => [
                    'notes' => [],
                    'warnings' => ['Fatal backend error: ' . $e->getMessage()],
                ],
            ];
        }
    }

    private function safe(callable $callback, array &$warnings, string $label): array
    {
        try {
            $result = $callback();
            return is_array($result) ? $result : [];
        } catch (Throwable $e) {
            $warnings[] = $label . ': ' . $e->getMessage();
            return [];
        }
    }

    private function fetchEmailRows(PDO $pdo, string $table, string $entityType): array
    {
        if (!$this->tableExists($pdo, $table)) {
            throw new \RuntimeException("Table {$table} does not exist.");
        }
        if (!$this->tableExists($pdo, 'entity_email_address')) {
            throw new \RuntimeException('Table entity_email_address does not exist.');
        }
        if (!$this->tableExists($pdo, 'email_address')) {
            throw new \RuntimeException('Table email_address does not exist.');
        }

        $emailLowerColumn = $this->firstExistingColumn($pdo, 'email_address', ['lower', 'lower_cased', 'lowerCase']);
        if ($emailLowerColumn === null) {
            throw new \RuntimeException('No lowercase email column found in email_address table.');
        }

        $nameExpression = $this->buildNameExpression($pdo, $table, 'r');

        $sql = "
            SELECT
                r.id AS id,
                {$nameExpression} AS name,
                ea.`{$emailLowerColumn}` AS value
            FROM `{$table}` r
            INNER JOIN `entity_email_address` eea
                ON eea.entity_id = r.id
                AND eea.entity_type = :entityType
                AND eea.deleted = 0
            INNER JOIN `email_address` ea
                ON ea.id = eea.email_address_id
                AND ea.deleted = 0
            WHERE
                r.deleted = 0
                AND ea.`{$emailLowerColumn}` IS NOT NULL
                AND ea.`{$emailLowerColumn}` <> ''
            ORDER BY ea.`{$emailLowerColumn}` ASC, name ASC
        ";

        $statement = $pdo->prepare($sql);
        $statement->execute(['entityType' => $entityType]);
        $rows = $statement->fetchAll(PDO::FETCH_ASSOC) ?: [];

        foreach ($rows as &$row) {
            $row['entityType'] = $entityType;
            $row['displayValue'] = $row['value'];
        }

        return $rows;
    }

    private function fetchDirectRows(PDO $pdo, string $table, string $entityType, string $mode, array $columnList): array
    {
        if (!$this->tableExists($pdo, $table)) {
            throw new \RuntimeException("Table {$table} does not exist.");
        }

        foreach ($columnList as $column) {
            if (!$this->columnExists($pdo, $table, $column)) {
                throw new \RuntimeException("Column {$table}.{$column} does not exist.");
            }
        }

        $nameExpression = $this->buildNameExpression($pdo, $table);
        $selectParts = ['`id`', $nameExpression . ' AS `name`'];
        foreach ($columnList as $column) {
            $selectParts[] = '`' . $column . '`';
        }

        $sql = 'SELECT ' . implode(', ', $selectParts) . ' FROM `' . $table . '` WHERE `deleted` = 0 ORDER BY `name` ASC';
        $statement = $pdo->query($sql);
        $rows = $statement ? ($statement->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
        $output = [];

        foreach ($rows as $row) {
            $normalized = null;
            $display = null;

            if ($mode === 'website') {
                $display = trim((string) ($row['website'] ?? ''));
                $normalized = $this->normalizeWebsite($display);
            }

            if ($mode === 'address') {
                $addressParts = [];
                foreach ($columnList as $column) {
                    $addressParts[] = (string) ($row[$column] ?? '');
                }
                $display = $this->displayAddress($addressParts);
                $normalized = $this->normalizeAddress($addressParts);
            }

            if (!$normalized) {
                continue;
            }

            $output[] = [
                'id' => $row['id'],
                'name' => $row['name'] ?? '',
                'value' => $normalized,
                'displayValue' => $display ?: $normalized,
                'entityType' => $entityType,
            ];
        }

        return $output;
    }

    private function buildGroups(array $rows): array
    {
        $groupMap = [];

        foreach ($rows as $row) {
            $normalized = trim((string) ($row['value'] ?? ''));
            if ($normalized === '') {
                continue;
            }

            if (!array_key_exists($normalized, $groupMap)) {
                $groupMap[$normalized] = [
                    'value' => $normalized,
                    'displayValue' => $row['displayValue'] ?? $normalized,
                    'items' => [],
                ];
            }

            $recordKey = ($row['entityType'] ?? '') . '::' . ($row['id'] ?? '');
            $exists = false;
            foreach ($groupMap[$normalized]['items'] as $existingItem) {
                if (($existingItem['recordKey'] ?? null) === $recordKey) {
                    $exists = true;
                    break;
                }
            }
            if ($exists) {
                continue;
            }

            $groupMap[$normalized]['items'][] = [
                'recordKey' => $recordKey,
                'id' => $row['id'],
                'name' => $row['name'] ?: '(no name)',
                'entityType' => $row['entityType'] ?? '',
                'url' => '#' . ($row['entityType'] ?? '') . '/view/' . ($row['id'] ?? ''),
                'displayValue' => $row['displayValue'] ?? $normalized,
            ];
        }

        $groups = [];
        foreach ($groupMap as $group) {
            if (count($group['items']) < 2) {
                continue;
            }
            usort($group['items'], function (array $a, array $b): int {
                return strcmp(mb_strtolower((string) $a['name']), mb_strtolower((string) $b['name']));
            });
            $group['count'] = count($group['items']);
            $groups[] = $group;
        }

        usort($groups, function (array $a, array $b): int {
            $countCmp = ($b['count'] ?? 0) <=> ($a['count'] ?? 0);
            return $countCmp !== 0 ? $countCmp : strcmp((string) ($a['value'] ?? ''), (string) ($b['value'] ?? ''));
        });

        return $groups;
    }

    private function buildSummary(array $groups): array
    {
        $recordsInGroups = 0;
        $maxCluster = 0;

        foreach ($groups as $group) {
            $count = (int) ($group['count'] ?? 0);
            $recordsInGroups += $count;
            $maxCluster = max($maxCluster, $count);
        }

        return [
            'duplicateGroups' => count($groups),
            'duplicateRecords' => $recordsInGroups,
            'maxCluster' => $maxCluster,
        ];
    }


    private function buildNameExpression(PDO $pdo, string $table, string $alias = ''): string
    {
        $prefix = $alias !== '' ? '`' . $alias . '`.' : '';

        if ($this->columnExists($pdo, $table, 'name')) {
            return $prefix . '`name`';
        }

        $hasFirst = $this->columnExists($pdo, $table, 'first_name');
        $hasLast = $this->columnExists($pdo, $table, 'last_name');

        if ($hasFirst && $hasLast) {
            return "TRIM(CONCAT(COALESCE({$prefix}`first_name`, ''), ' ', COALESCE({$prefix}`last_name`, '')))";
        }

        if ($hasLast) {
            return $prefix . '`last_name`';
        }

        if ($hasFirst) {
            return $prefix . '`first_name`';
        }

        return "''";
    }

    private function normalizeWebsite(string $value): ?string
    {
        $value = trim(mb_strtolower($value));
        if ($value === '') {
            return null;
        }
        $value = preg_replace('/\s+/', '', $value);
        $value = preg_replace('#^https?://#', '', $value);
        $value = preg_replace('#^www\.#', '', $value);
        $value = preg_replace('#/$#', '', $value);
        if (!$value) {
            return null;
        }
        $value = explode('?', $value, 2)[0];
        $value = explode('#', $value, 2)[0];
        return $value !== '' ? $value : null;
    }

    private function normalizeAddress(array $parts): ?string
    {
        $cleanParts = [];
        foreach ($parts as $part) {
            $part = trim(mb_strtolower((string) $part));
            $part = preg_replace('/\s+/', ' ', $part ?? '');
            $part = preg_replace('/[,;]+/', ' ', $part ?? '');
            $part = trim((string) $part);
            if ($part !== '') {
                $cleanParts[] = $part;
            }
        }
        if (count($cleanParts) < 2) {
            return null;
        }
        $value = implode(' | ', $cleanParts);
        return $value !== '' ? $value : null;
    }

    private function displayAddress(array $parts): string
    {
        $cleanParts = [];
        foreach ($parts as $part) {
            $part = trim((string) $part);
            if ($part !== '') {
                $cleanParts[] = $part;
            }
        }
        return implode(', ', $cleanParts);
    }

    private function tableExists(PDO $pdo, string $table): bool
    {
        try {
            $statement = $pdo->prepare('SHOW TABLES LIKE :table');
            $statement->execute(['table' => $table]);
            return (bool) $statement->fetchColumn();
        } catch (Throwable) {
            return false;
        }
    }

    private function columnExists(PDO $pdo, string $table, string $column): bool
    {
        try {
            $statement = $pdo->query('SHOW COLUMNS FROM `' . $table . '` LIKE ' . $pdo->quote($column));
            return (bool) ($statement ? $statement->fetch(PDO::FETCH_ASSOC) : false);
        } catch (Throwable) {
            return false;
        }
    }

    private function firstExistingColumn(PDO $pdo, string $table, array $columns): ?string
    {
        foreach ($columns as $column) {
            if ($this->columnExists($pdo, $table, $column)) {
                return $column;
            }
        }
        return null;
    }
}
