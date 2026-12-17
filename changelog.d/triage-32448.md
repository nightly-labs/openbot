### Fixed

- Shared tables: after an agent adds, removes or renames a column, the next read of the table now shows the correct column names. Before, the first read after the change showed the old column names, so a value could show under the wrong column or have no name.
