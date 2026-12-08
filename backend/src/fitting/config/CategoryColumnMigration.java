package fitting.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Tables made before accessories existed allow only the old three categories (an H2 enum column), and ddl-auto does not
 * change a column. This turns the column into a plain string; running it again changes nothing.
 */
@Component
public class CategoryColumnMigration implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(CategoryColumnMigration.class);

	private final JdbcTemplate jdbc;

	public CategoryColumnMigration(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	@Override
	public void run(ApplicationArguments args) {
		for (String table : new String[] { "outfit_items", "catalog_items" }) {
			try {
				jdbc.execute("alter table " + table + " alter column category set data type varchar(12)");
			} catch (RuntimeException e) {
				log.warn("Could not widen {}.category: {}", table, e.getMessage());
			}
		}
	}
}
