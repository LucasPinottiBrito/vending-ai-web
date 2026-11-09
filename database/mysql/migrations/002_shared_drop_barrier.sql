-- Apply with machine idle after backup. Preserve historical commands and inventory.
UPDATE slots SET sensor_column_id = 1 WHERE machine_id = 1 AND motor_id BETWEEN 1 AND 16 AND sensor_column_id <> 1;
